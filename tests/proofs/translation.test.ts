/** Runs the Lean generated from position.ts beside position.ts itself. Proofs only cover the Lean. */
import { execFile, spawn } from 'node:child_process'
import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import { promisify } from 'node:util'
import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { positionAt, type Position } from '../../src/core/position.ts'
import type { Track } from '../../src/core/track.ts'
import { millis } from '../../src/core/units.ts'
import { anyTrack } from '../unit/tracks.ts'

const run = promisify(execFile)
const RIDES = 20_000

async function compiledLean(): Promise<{ folder: string; path: string }> {
  const folder = await mkdtemp(join(tmpdir(), 'fitrace-lean-'))
  const types = await readFile('src/core/position.types.lean', 'utf8')
  const runnable = types.replace(/^opaque (latE7|lonE7) \(n : Int\) : (\w+)$/gm, 'def $1 (n : Int) : $2 := n')
  await writeFile(join(folder, 'position.types.lean'), runnable)
  await cp('src/core/position.def.lean', join(folder, 'position.def.lean'))
  await cp('lean-toolchain', join(folder, 'lean-toolchain'))
  await cp('tests/proofs/Run.lean', join(folder, 'Run.lean'))
  const { stdout } = await run('lake', ['env', 'printenv', 'LEAN_PATH'])
  const path = `${folder}:${stdout.trim()}`
  for (const module of ['position.types', 'position.def']) {
    await run('lean', ['-o', `${module}.olean`, `${module}.lean`], leanIn(folder, path))
  }
  return { folder, path }
}

function leanIn(folder: string, path: string) {
  return { cwd: folder, env: { ...process.env, LEAN_PATH: path } }
}

async function leanAnswers(questions: readonly string[]): Promise<string[]> {
  const { folder, path } = await compiledLean()
  const lean = spawn('lean', ['--run', 'Run.lean'], { ...leanIn(folder, path), stdio: ['pipe', 'pipe', 'inherit'] })
  lean.stdin.end(questions.join('\n'))
  return (await text(lean.stdout)).trimEnd().split('\n')
}

function question(track: Track, time: number): string {
  return [time, ...track.flatMap((sample) => [sample.time, sample.lat, sample.lon])].join(' ')
}

function answer(position: Position): string {
  switch (position.status) {
    case 'NotStarted':
    case 'Gap':
      return position.status
    case 'Live':
    case 'Finished':
      return [position.status, position.lat, position.lon].join(' ')
  }
}

test('the Lean we prove things about gives the same answers as the TypeScript we ship', async () => {
  const anyCase = fc.tuple(anyTrack, fc.nat(), fc.integer({ min: -6_000, max: 6_000 }), fc.boolean())
  const cases = await fc.sample(anyCase, { numRuns: RIDES })
  const asked = cases.map(([track, pick, near, isExact]) => {
    const sample = track[pick % track.length] ?? track[0]
    return { track, time: sample.time + (isExact ? 0 : near) }
  })
  const ours = asked.map(({ track, time }) => answer(positionAt(track, millis(time))))
  const statuses = new Set(ours.map((line) => line.split(' ')[0]))
  expect([...statuses].sort()).toEqual(['Finished', 'Gap', 'Live', 'NotStarted'])
  const lean = await leanAnswers(asked.map(({ track, time }) => question(track, time)))
  const differences = asked.flatMap(({ track, time }, index) =>
    lean[index] === ours[index] ? [] : [`${question(track, time)}: Lean ${String(lean[index])}, TypeScript ${String(ours[index])}`],
  )
  expect(differences.slice(0, 5)).toEqual([])
  expect(lean).toHaveLength(RIDES)
})

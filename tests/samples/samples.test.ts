/** Checks the FIT reader and lap finder on public recordings, against an independent decoder. */
import { execFile } from 'node:child_process'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { beforeAll, expect, test } from 'vitest'
import { analyze, comparisonScene } from '../../src/app/comparison.ts'
import { seconds } from '../../src/core/units.ts'
import { decodeFit } from '../../src/readers/fit/decode.ts'
import { readFit } from '../../src/readers/fit/read.ts'

const run = promisify(execFile)
const FOLDER = 'rides/samples'
const SOURCES = [
  ['dtcooper/python-fitparse', 'd88bb6997138c38d0c578aeaaf4108df0711d1f6'],
  ['msimms/TestFilesForFitnessApps', 'f38b1de0ecc2431504da8d7c7971422ba1162e14'],
  ['muktihari/fit', '5e474ea9cbc479ed0f03cb76660f1edf29655791'],
  ['tormoder/fit', 'e0d27005ab71b74f34a64f9fab836d375fac875b'],
] as const
const FILES_IN_SOURCES = 115

let files: string[] = []

async function download(repository: string, commit: string): Promise<void> {
  const folder = join(FOLDER, commit)
  if (await readdir(folder).then(() => true, () => false)) return
  const response = await fetch(`https://codeload.github.com/${repository}/tar.gz/${commit}`)
  if (!response.ok) throw new Error(`${repository}: ${String(response.status)}`)
  const archive = join(FOLDER, `${commit}.tar.gz`)
  await mkdir(FOLDER, { recursive: true })
  await writeFile(archive, new Uint8Array(await response.arrayBuffer()))
  const { stdout } = await run('tar', ['-tzf', archive], { maxBuffer: 2 ** 26 })
  const recordings = stdout.split('\n').filter((path) => /\.fit$/i.test(path))
  await mkdir(folder)
  await run('tar', ['-xzf', archive, '-C', folder, ...recordings])
}

beforeAll(async () => {
  for (const [repository, commit] of SOURCES) await download(repository, commit)
  const found = await readdir(FOLDER, { recursive: true })
  files = found.filter((path) => /\.fit$/i.test(path)).map((path) => join(FOLDER, path))
})

async function bytesOf(file: string): Promise<Uint8Array> {
  return new Uint8Array(await readFile(file))
}

test('every record matches the independent decoder', async () => {
  expect(files).toHaveLength(FILES_IN_SOURCES)
  const oracle = ['run', '--no-project', '--with', 'fitdecode==0.11.0', 'python', '-I', 'tests/samples/oracle.py']
  const { stdout } = await run('uv', [...oracle, ...files], { maxBuffer: 2 ** 28 })
  const ours = await Promise.all(
    files.map(async (file) => {
      const { records } = decodeFit(await bytesOf(file))
      return [file, records.map(({ time, lat, lon }) => [time ?? null, lat ?? null, lon ?? null])]
    }),
  )
  expect(JSON.stringify(Object.fromEntries(ours))).toBe(JSON.stringify(JSON.parse(stdout)))
})

test('every ride can be analyzed, and none lasts implausibly long', async () => {
  for (const file of files) {
    const result = readFit(await bytesOf(file))
    if (result.kind === 'refused') continue
    const { track } = result
    const analysis = analyze([{ name: 'ride', track, offset: seconds(0) }])
    if (analysis) comparisonScene(analysis, analysis.suggestedPair)
    expect(((track.at(-1)?.time ?? 0) - track[0].time) / 3_600_000, file).toBeLessThan(30)
  }
})

test('two watches worn on one 400 m running track both measure 400 m laps', async () => {
  const watches = files.filter((file) => file.includes('track_run'))
  expect(watches).toHaveLength(2)
  for (const file of watches) {
    const result = readFit(await bytesOf(file))
    const analysis = result.kind === 'loaded' ? analyze([{ name: 'run', track: result.track, offset: seconds(0) }]) : undefined
    expect(Math.abs((analysis?.course.length ?? 0) - 400)).toBeLessThan(4)
  }
})

/** Loads generated laps into the page, and switches between its views. */
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Track } from '../../src/core/track.ts'
import { toFit } from '../support/fit.ts'
import { loopRide, toCsv, type LoopRide } from '../support/loops.ts'
import { rodney } from './browser.ts'
import { utc } from './screens.ts'

export const SLOW_SPOT = { from: 400, to: 500, extraSeconds: 10 }

export async function loadLoops(name: string, startUtc: string, ride: LoopRide): Promise<void> {
  await loadBytes(`${name}.csv`, toCsv(noisyLoops(startUtc, ride)))
}

export async function loadFitLoops(name: string, startUtc: string, ride: LoopRide): Promise<void> {
  await loadBytes(`${name}.fit`, toFit(noisyLoops(startUtc, ride)))
}

export function loopCsv(ride: LoopRide): string {
  return toCsv(noisyLoops('2026-06-01T10:00:00Z', ride))
}

export function noisyLoops(startUtc: string, ride: LoopRide): Track {
  return loopRide({ noiseMeters: 1.5, ...ride, startMs: utc(startUtc) })
}

export async function loadBytes(fileName: string, content: string | Uint8Array): Promise<void> {
  const folder = await mkdtemp(join(tmpdir(), 'fitrace-'))
  const path = join(folder, fileName)
  await writeFile(path, content)
  await rodney('file', 'input[type=file]', path)
  await rodney('waitstable')
}

export async function openView(name: 'Replay' | 'Losses' | 'Stretch' | 'Laps'): Promise<void> {
  await rodney('click', `[data-view="${name}"]`)
}

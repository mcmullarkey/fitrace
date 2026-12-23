/** Loads generated laps into the page, and switches between its views. */
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loopRide, toCsv, type LoopRide } from '../support/loops.ts'
import { rodney } from './browser.ts'
import { utc } from './screens.ts'

export const SLOW_SPOT = { from: 400, to: 500, extraSeconds: 10 }

export async function loadLoops(name: string, startUtc: string, ride: LoopRide): Promise<void> {
  const folder = await mkdtemp(join(tmpdir(), 'fitrace-'))
  const path = join(folder, `${name}.csv`)
  await writeFile(path, toCsv(loopRide({ noiseMeters: 1.5, ...ride, startMs: utc(startUtc) })))
  await rodney('file', 'input[type=file]', path)
  await rodney('waitstable')
}

export async function openView(name: 'Losses' | 'Replay' | 'Laps'): Promise<void> {
  await rodney('click', `[data-view="${name}"]`)
}

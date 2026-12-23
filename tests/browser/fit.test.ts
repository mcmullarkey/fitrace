import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { toFit } from '../support/fit.ts'
import { DOT_LABELS, rodney, startApp } from './browser.ts'
import { loadBytes, loadFitLoops, loadLoops, noisyLoops, openView, SLOW_SPOT } from './loop-files.ts'

let app: Awaited<ReturnType<typeof startApp>>

beforeAll(async () => {
  app = await startApp()
})

afterAll(async () => {
  await app.stop()
})

beforeEach(async () => {
  await rodney('open', app.url)
  await rodney('waitload')
})

const SLOW = { laps: 3, slow: SLOW_SPOT }
const ONE_LAP = noisyLoops('2026-06-01T10:00:00Z', { laps: 1 })

async function answer(): Promise<string> {
  await openView('Losses')
  return rodney('text', '.losses')
}

test('FIT files give exactly the same answer as the same rides in CSV', async () => {
  await loadLoops('slow', '2026-06-01T10:00:03Z', SLOW)
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  const fromCsv = await answer()
  expect(fromCsv).toContain('slow lost')
  await rodney('open', app.url)
  await rodney('waitload')
  await loadFitLoops('slow', '2026-06-01T10:00:03Z', SLOW)
  await loadFitLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  expect(await answer()).toBe(fromCsv)
})

test('a FIT file and a CSV file can be compared with each other', async () => {
  await loadFitLoops('slow', '2026-06-01T10:00:03Z', SLOW)
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  expect(await answer()).toContain('slow lost')
})

test('a FIT file cut short still loads, with a warning', async () => {
  const whole = toFit(ONE_LAP)
  await loadBytes('cut.fit', whole.slice(0, whole.length / 2))
  expect(await rodney('js', DOT_LABELS)).toContain('cut: Live')
  expect(await rodney('text', '[data-problems]')).toContain('the file ends early')
})

test('a ZIP export is refused with what to do about it', async () => {
  await loadBytes('export.zip', Uint8Array.from([0x50, 0x4b, 3, 4, 20, 0]))
  expect(await rodney('text', '[data-problems]')).toContain('unzip it')
})

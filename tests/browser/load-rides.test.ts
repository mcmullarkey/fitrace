import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { DOT_LABELS, load, rodney, startApp } from './browser.ts'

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

function dotLabels(): Promise<string> {
  return rodney('js', DOT_LABELS)
}

async function otherSitesContacted(): Promise<number> {
  const count = await rodney(
    'js',
    `performance.getEntriesByType('resource').filter(({ name }) => name.startsWith('http') && !name.startsWith(location.origin)).length`,
  )
  return Number(count)
}

test('loading two rides shows both paths, and a dot for the one already riding', async () => {
  await load('rider-a')
  await load('rider-b')
  expect(await rodney('text', '[data-time]')).toBe('2026-06-01 10:00:00 UTC')
  expect(await dotLabels()).toBe('rider-a: Live at 51.5070000, -0.1700000')
  expect(await rodney('count', '.leaflet-overlay-pane path')).toBe('2')
})

test('dropping a file on the page loads it', async () => {
  const drop = `(() => {
    const files = new DataTransfer()
    files.items.add(new File(['timestamp,lat,lon\\n2026-06-01T10:00:00Z,51.5,-0.17\\n'], 'dropped.csv'))
    document.body.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: files }))
  })()`
  await rodney('js', drop)
  await rodney('waitstable')
  expect(await dotLabels()).toBe('dropped: Live at 51.5000000, -0.1700000')
})

test('skipped rows are listed with their line and reason', async () => {
  await load('rider-b')
  expect(await rodney('text', '[data-problems]')).toContain('line 5')
})

test('a file without a required column is refused with a reason', async () => {
  await load('no-latitude')
  expect(await rodney('text', '[data-problems]')).toContain('lat')
  expect(await dotLabels()).toBe('')
})

test('no other site is contacted before a ride loads, or with tiles off', async () => {
  expect(await otherSitesContacted()).toBe(0)
  await rodney('click', '[data-tiles]')
  await load('rider-a')
  await rodney('waitidle')
  expect(await otherSitesContacted()).toBe(0)
  expect(await dotLabels()).toBe('rider-a: Live at 51.5070000, -0.1700000')
  await rodney('screenshot', '-w', '1200', '-h', '800', 'screenshots/slice-1-no-tiles.png')
})

test('street tiles load once a ride does', async () => {
  await load('rider-a')
  await rodney('waitidle')
  expect(await otherSitesContacted()).toBeGreaterThan(0)
})

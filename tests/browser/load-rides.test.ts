import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { rodney, startApp } from './browser.ts'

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

async function load(fixture: string): Promise<void> {
  await rodney('file', 'input[type=file]', `tests/fixtures/${fixture}.csv`)
  await rodney('waitstable')
}

function dotLabels(): Promise<string> {
  return rodney('js', `[...document.querySelectorAll('[data-dot]')].map((dot) => dot.ariaLabel).join(' | ')`)
}

async function otherSitesContacted(): Promise<number> {
  const count = await rodney(
    'js',
    `performance.getEntriesByType('resource').filter(({ name }) => name.startsWith('http') && !name.startsWith(location.origin)).length`,
  )
  return Number(count)
}

test('loading two rides shows two dots at the time the last rider starts', async () => {
  await load('rider-a')
  await load('rider-b')

  expect(await rodney('text', '[data-time]')).toBe('2026-06-01 10:00:05 UTC')
  expect(await dotLabels()).toBe(
    'rider-a: Live at 51.5073882, -0.1695000 | rider-b: Live at 51.5067000, -0.1700000',
  )
  const aIsNorthEastOfB = `(() => {
    const [a, b] = [...document.querySelectorAll('[data-dot]')].map((dot) => dot.getBoundingClientRect())
    return a.x > b.x && a.y < b.y
  })()`
  expect(await rodney('js', aIsNorthEastOfB)).toBe('true')

  await rodney('waitidle')
  await rodney('screenshot', '-w', '1200', '-h', '800', 'screenshots/slice-1-two-rides.png')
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

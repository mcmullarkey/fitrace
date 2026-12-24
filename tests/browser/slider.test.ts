import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { load, rodney, startApp } from './browser.ts'
import { everySecondShuffled, expectedScreen, readRider, screensAt, utc } from './screens.ts'

const RIDERS = ['rider-a', 'rider-b']
const FIRST = utc('2026-06-01T10:00:00Z')
const LAST = utc('2026-06-01T10:01:05Z')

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
  for (const rider of RIDERS) await load(rider)
})

test('dragging the slider moves both dots to the same selected time', async () => {
  const [screen] = await screensAt([utc('2026-06-01T10:00:30Z')])
  expect(screen).toBe(
    '2026-06-01 10:00:30 UTC | rider-a: Live at 51.5085000, -0.1670000 | rider-b: Live at 51.5081489, -0.1677500',
  )
  const aIsNorthEastOfB = `(() => {
    const [a, b] = [...document.querySelectorAll('[data-dot]')].map((dot) => dot.getBoundingClientRect())
    return a.x > b.x && a.y < b.y
  })()`
  expect(await rodney('js', aIsNorthEastOfB)).toBe('true')
  await rodney('waitidle')
  await rodney('screenshot', '-w', '1200', '-h', '800', 'screenshots/slice-2-slider.png')
})

test('the slider spans the earliest start to the latest finish in 1 s steps', async () => {
  const range = `(({ min, max, step, value }) => [min, max, step, value].join(' '))(document.querySelector('[aria-label="Race time"]'))`
  expect(await rodney('js', range)).toBe([FIRST, LAST, 1000, FIRST].join(' '))
})

test('the slider explains how to move one second at a time', async () => {
  const hint = `document.getElementById(document.querySelector('[aria-label="Race time"]').getAttribute('aria-describedby') ?? '')?.innerText ?? ''`
  expect(await rodney('js', hint)).toBe('Click the slider dot, then press ← or → to move 1 second.')
})

test('at every slider position, visited out of order, the screen matches positionAt', async () => {
  await load('rider-c')
  const riders = await Promise.all([...RIDERS, 'rider-c'].map((name) => readRider(name, 0)))
  const times = everySecondShuffled(FIRST, LAST)
  expect(times).toHaveLength(66)
  expect(await screensAt(times)).toEqual(times.map((time) => expectedScreen(riders, time)))
})

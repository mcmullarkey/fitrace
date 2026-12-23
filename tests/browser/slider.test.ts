import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { positionAt } from '../../src/core/position.ts'
import { formatUtc, parseUtc } from '../../src/core/time.ts'
import type { Track } from '../../src/core/track.ts'
import { formatDegrees, millis, type Millis } from '../../src/core/units.ts'
import { readCsv } from '../../src/readers/csv.ts'
import { DOT_LABELS, load, rodney, startApp } from './browser.ts'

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
  const range = `(({ min, max, step, value }) => [min, max, step, value].join(' '))(document.querySelector('[type=range]'))`
  expect(await rodney('js', range)).toBe([FIRST, LAST, 1000, FIRST].join(' '))
})

test('the slider explains how to move one second at a time', async () => {
  const hint = `document.getElementById(document.querySelector('[type=range]').getAttribute('aria-describedby') ?? '')?.innerText ?? ''`
  expect(await rodney('js', hint)).toBe('Click the slider dot, then press ← or → to move 1 second.')
})

test('at every slider position, visited out of order, the screen matches positionAt', async () => {
  await load('rider-c')
  const riders = [...RIDERS, 'rider-c']
  const tracks = await Promise.all(riders.map(readFixture))
  const count = (LAST - FIRST) / 1000 + 1
  const times = Array.from({ length: count }, (_, i) => millis(FIRST + ((i * 29) % count) * 1000))
  expect(new Set(times).size).toBe(66)
  expect(await screensAt(times)).toEqual(times.map((time) => expectedScreen(riders, tracks, time)))
})

async function screensAt(times: readonly Millis[]): Promise<string[]> {
  const visit = `((times) => {
    const slider = document.querySelector('[type=range]')
    return times.map((time) => {
      slider.value = String(time)
      slider.dispatchEvent(new Event('input', { bubbles: true }))
      return [document.querySelector('[data-time]').textContent, ${DOT_LABELS}].filter(Boolean).join(' | ')
    }).join('\\n')
  })([${times.join(',')}])`
  return (await rodney('js', visit)).split('\n')
}

function expectedScreen(riders: string[], tracks: readonly Track[], time: Millis): string {
  const dots = tracks.flatMap((track, index) => {
    const position = positionAt(track, time)
    if (position.status === 'NotStarted' || position.status === 'Gap') return []
    const place = `${formatDegrees(position.lat)}, ${formatDegrees(position.lon)}`
    return [`${riders[index] ?? ''}: ${position.status} at ${place}`]
  })
  return [formatUtc(time), ...dots].join(' | ')
}

async function readFixture(name: string): Promise<Track> {
  const result = readCsv(await readFile(`tests/fixtures/${name}.csv`, 'utf8'))
  if (result.kind === 'refused') throw new Error(result.reason)
  return result.track
}

function utc(text: string): Millis {
  const time = parseUtc(text)
  if (time === undefined) throw new Error(`${text} is not a UTC time`)
  return time
}

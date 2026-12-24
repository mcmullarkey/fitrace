import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { rodney, startApp } from './browser.ts'
import { loadLoops, openView, SLOW_SPOT } from './loop-files.ts'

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

type Shown = { headline: string; spots: string[]; seconds: number[] }

async function shown(): Promise<Shown> {
  const spotData = (field: string) =>
    `[...document.querySelectorAll('[data-spot]')].map((spot) => spot.dataset.${field}).join(',')`
  const spots = await rodney('js', spotData('spot'))
  const lostMs = await rodney('js', spotData('lostMs'))
  return {
    headline: await rodney('js', `document.querySelector('[data-headline]').textContent`),
    spots: spots.split(','),
    seconds: lostMs.split(',').map((ms) => Number(ms) / 1000),
  }
}

function startsNear400(spot: string | undefined): boolean {
  return Math.abs(Number(spot?.split('–')[0]) - 400) <= 20
}

test('two riders: the total and the place where the time went are both found', async () => {
  await loadLoops('slow', '2026-06-01T10:00:03Z', { laps: 3, startMeters: -10, slow: SLOW_SPOT })
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  const { headline, spots, seconds } = await shown()
  expect(headline).toMatch(/^slow lost (9\.[5-9]|10\.[0-5]) s per lap to fast$/)
  expect(startsNear400(spots[0])).toBe(true)
  expect(seconds[0]).toBeGreaterThan(9)
  await rodney('waitidle')
  await rodney('screenshot', '-w', '1200', '-h', '900', 'screenshots/time-loss.png')
})

test('time lost where nothing was recorded is reported as unknown, never as a spot', async () => {
  const incident = { at: 400, seconds: 60, isRecorded: false, metersOn: 48 }
  await loadLoops('slow', '2026-06-01T10:00:03Z', { laps: 3, incident })
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  await openView('Losses')
  expect((await shown()).spots).toEqual([''])
  const note = await rodney('js', `document.querySelector('[data-unknown]').textContent`)
  expect(note).toMatch(/^5[345]\.\d s was lost where a ride left the course or was not recorded\./)
  await rodney('waitidle')
  await rodney('screenshot', '-w', '1200', '-h', '900', 'screenshots/unknown.png')
})

test('dragging across the chart measures that stretch', async () => {
  await loadLoops('slow', '2026-06-01T10:00:03Z', { laps: 3, slow: SLOW_SPOT })
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  await openView('Laps')
  expect(await dragChart(350, 550)).toMatch(/^3[45]\d–5[45]\d m \+(9\.[5-9]|10\.\d) s$/)
  expect(await dragChart(1_100, 700)).toMatch(/^(69|70|71)\d–(109|110|111|112)\d m [+−]0\.\d s$/)
  await rodney('click', '[data-clear]')
  expect(await rodney('visible', '[data-selection]').catch(() => 'hidden')).toBe('hidden')
})

test('a spot zooms the map, and one button returns to the whole course', async () => {
  await loadLoops('slow', '2026-06-01T10:00:03Z', { laps: 3, slow: SLOW_SPOT })
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  await openView('Losses')
  expect(await rodney('js', courseIsInView)).toBe('true')
  await rodney('click', '[data-spot]')
  expect(await rodney('js', courseIsInView)).toBe('false')
  await rodney('click', '[data-whole-course]')
  expect(await rodney('js', courseIsInView)).toBe('true')
})

test('the gap at the finish is the head start plus all the time lost', async () => {
  await loadLoops('slow', '2026-06-01T10:00:03Z', { laps: 3, slow: SLOW_SPOT })
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  await openView('Replay')
  await moveSlider('Number(slider.max)')
  expect(await rodney('js', gapOf(1))).toBe('Leader')
  expect(await rodney('js', gapOf(0))).toMatch(/^\+3[23]\.\d s$/)
  await moveSlider('Number(slider.min) + 65000')
  expect(await rodney('text', '[data-clock]')).toBe('1:05')
})

const courseIsInView = `(() => {
  const frame = document.querySelector('.map').getBoundingClientRect()
  return [...document.querySelectorAll('.leaflet-overlay-pane path')].every((path) => {
    const box = path.getBoundingClientRect()
    return box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom
  })
})()`

const gapOf = (rider: number) => `document.querySelectorAll('[data-gap]')[${String(rider)}].textContent`

async function moveSlider(value: string): Promise<void> {
  await rodney(
    'js',
    `(() => {
      const slider = document.querySelector('[type=range]')
      slider.value = String(${value})
      slider.dispatchEvent(new Event('input', { bubbles: true }))
    })()`,
  )
}

function dragChart(fromMeters: number, toMeters: number): Promise<string> {
  return rodney(
    'js',
    `(() => {
      const chart = document.querySelector('[data-chart]')
      const box = chart.getBoundingClientRect()
      const send = (type, meters) => chart.dispatchEvent(new PointerEvent(type, {
        bubbles: true, button: 0, clientX: box.left + (meters / 1200) * box.width, clientY: box.top + 10,
      }))
      send('pointerdown', ${String(fromMeters)})
      send('pointermove', ${String((fromMeters + toMeters) / 2)})
      send('pointermove', ${String(toMeters)})
      send('pointerup', ${String(toMeters)})
      return document.querySelector('[data-selection]').textContent
    })()`,
  )
}

test('the same rider on another day compares the same way', async () => {
  await loadLoops('october', '2026-10-01T08:00:00Z', { laps: 2, slow: SLOW_SPOT })
  await loadLoops('june', '2026-06-01T10:00:00Z', { laps: 3 })
  const { headline, spots } = await shown()
  expect(headline).toMatch(/^october lost (9\.[5-9]|10\.[0-5]) s per lap to june$/)
  expect(startsNear400(spots[0])).toBe(true)
})

test('one ride alone compares its slowest lap with its fastest', async () => {
  await loadLoops('solo', '2026-06-01T10:00:00Z', { laps: 3 })
  expect((await shown()).headline).toMatch(/^solo · lap \d (lost|gained) 0\.\d s (to|on) solo · lap \d$/)
})

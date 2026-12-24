import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { doubleClick, drag, rodney, startApp } from './browser.ts'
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

test('dragging across the chart picks that stretch', async () => {
  await loadSlowAndFast()
  await openView('Stretch')
  expect(await dragChart(350, 550)).toMatch(/^3[45]\d–5[45]\d m \+(9\.[5-9]|10\.\d) s$/)
  expect(await dragChart(1_100, 700)).toMatch(/^(69|70|71)\d–(109|110|111|112)\d m [+−]0\.\d s$/)
  await rodney('click', '[data-whole-course]')
  expect(await rodney('count', '[data-selection]')).toBe('0')
  expect(await rodney('js', courseIsInView)).toBe('true')
})

test('dragging along the course on the map picks that stretch and zooms to it', async () => {
  await loadSlowAndFast()
  await openView('Stretch')
  const picked = await dragAlongCourse(350, 550)
  expect(picked).toMatch(/^3[45]\d–5[45]\d m \+(9\.[5-9]|10\.\d) s$/)
  expect(await rodney('js', courseIsInView)).toBe('false')
  const shares = `[...document.querySelectorAll('[data-part]')].map((part) => part.dataset.part).join(' ')`
  const parts = (await rodney('js', shares)).split(' ').map(Number)
  expect(parts).toHaveLength(8)
  expect(parts.reduce((total, share) => total + share, 0)).toBe(100)
  expect(await rodney('text', '[data-verdict]')).toMatch(/was lost in just \d+ m/)
  await rodney('waitidle')
  await rodney('screenshot', '-w', '1440', '-h', '860', 'screenshots/stretch.png')
})

test('dragging back past the start line stops there', async () => {
  await loadSlowAndFast()
  await openView('Stretch')
  expect(await dragAlongCourse(100, -60)).toMatch(/^0–(9|10|11)\d m /)
})

test('dragging away from the course moves the map and picks nothing', async () => {
  await loadSlowAndFast()
  await openView('Stretch')
  const pathLeft = `document.querySelector('[data-grab]').getBoundingClientRect().left`
  const before = Number(await rodney('js', pathLeft))
  const [x, y] = await emptyMapSpot()
  await drag([[x, y], [x + 40, y], [x + 80, y]])
  expect(Number(await rodney('js', pathLeft)) - before).toBeGreaterThan(60)
  expect(await rodney('count', '[data-selection]')).toBe('0')
})

test.each(['Replay', 'Losses', 'Stretch', 'Laps'] as const)('in %s, a double-click zooms in close and one button returns', async (view) => {
  await loadSlowAndFast()
  await openView(view)
  expect(await rodney('visible', '[data-zoom-hint]')).toBe('true')
  expect(await rodney('visible', '[data-whole-course]').catch(() => 'hidden')).toBe('hidden')
  await doubleClick(await emptyMapSpot())
  expect(await rodney('js', courseIsInView)).toBe('false')
  await rodney('click', '[data-whole-course]')
  expect(await rodney('js', courseIsInView)).toBe('true')
})

test('the map draws the part that lost the most per meter thickest and darkest', async () => {
  const incident = { at: 450, seconds: 20, isRecorded: true }
  await loadLoops('slow', '2026-06-01T10:00:03Z', { laps: 3, incident, slow: SLOW_SPOT })
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  await openView('Losses')
  await rodney('click', '[data-spot]')
  const drawn = `[...document.querySelectorAll('path.part')].map((path) => {
    const [r, g, b] = getComputedStyle(path).stroke.match(/\\d+/g).map(Number)
    return [Number(path.getAttribute('stroke-width')), 0.2126 * r + 0.7152 * g + 0.0722 * b]
  })`
  const thinToThick = `${drawn}.sort((a, b) => a[0] - b[0])`
  expect(await rodney('js', `(() => {
    const parts = ${thinToThick}
    const thinnest = parts[0], thickest = parts.at(-1)
    return thickest[0] > 1.5 * thinnest[0] && thickest[1] < 0.5 * thinnest[1]
      && parts.every(([, light], i) => i === 0 || light <= parts[i - 1][1] + 0.5)
  })()`)).toBe('true')
})

test('a spot shows its parts and zooms the map, and one button returns to the whole course', async () => {
  await loadSlowAndFast()
  await openView('Losses')
  expect(await rodney('js', courseIsInView)).toBe('true')
  expect(await rodney('count', '[data-part]')).toBe('0')
  await rodney('click', '[data-spot]')
  expect(await rodney('js', courseIsInView)).toBe('false')
  expect(Number(await rodney('count', '[data-part]'))).toBeGreaterThan(4)
  await rodney('waitidle')
  await rodney('screenshot', '-w', '1440', '-h', '860', 'screenshots/spot.png')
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

async function loadSlowAndFast(): Promise<void> {
  await loadLoops('slow', '2026-06-01T10:00:03Z', { laps: 3, slow: SLOW_SPOT })
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
}

async function spotOnScreen(expression: string): Promise<[number, number]> {
  const [x, y] = (await rodney('js', `(${expression}).join(' ')`)).split(' ').map(Number)
  if (x === undefined || y === undefined) throw new Error('expected a place on the screen')
  return [x, y]
}

function emptyMapSpot(): Promise<[number, number]> {
  return spotOnScreen(`(() => {
    const { left, top, width, height } = document.querySelector('.map').getBoundingClientRect()
    return [left + width * 0.7, top + height * 0.5]
  })()`)
}

async function dragAlongCourse(fromMeters: number, toMeters: number): Promise<string> {
  const path: [number, number][] = []
  for (let step = 0; step <= 5; step += 1) {
    const meters = fromMeters + (step / 5) * (toMeters - fromMeters)
    path.push(
      await spotOnScreen(`(() => {
        const grab = document.querySelector('[data-grab]')
        const { x, y } = grab.getPointAtLength(((${String(meters)} + 1200) % 1200 / 1200) * grab.getTotalLength()).matrixTransform(grab.getScreenCTM())
        return [x, y]
      })()`),
    )
  }
  await drag(path)
  return rodney('attr', '[data-selection]', 'data-selection')
}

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
      const slider = document.querySelector('[aria-label="Race time"]')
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
      return document.querySelector('[data-selection]').dataset.selection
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

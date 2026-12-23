import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { load, rodney, startApp } from './browser.ts'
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

async function loadTwoRiders(): Promise<void> {
  await loadLoops('slow', '2026-06-01T10:00:03Z', { laps: 3, slow: SLOW_SPOT })
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
}

const PARTS = {
  headline: '[data-headline]',
  spots: '[data-spot]',
  numbers: '[data-spot-marker]',
  clock: '[data-clock]',
  slider: '[type=range]',
  dots: '[data-dot]',
  pickers: 'select',
  chart: '[data-chart]',
  offsets: '[type=number][aria-label^=Offset]',
}

async function visibleParts(): Promise<string> {
  return rodney(
    'js',
    `Object.entries(${JSON.stringify(PARTS)})
      .filter(([, selector]) => [...document.querySelectorAll(selector)].some((part) => part.checkVisibility()))
      .map(([name]) => name).join(' ')`,
  )
}

test('each view shows only what its question needs', async () => {
  await loadTwoRiders()
  expect(await visibleParts()).toBe('headline spots numbers')
  await openView('Replay')
  expect(await visibleParts()).toBe('clock slider dots')
  await openView('Laps')
  expect(await visibleParts()).toBe('headline pickers chart')
  await openView('Losses')
  expect(await visibleParts()).toBe('headline spots numbers')
})

test('the summary states exactly what the listed spots add up to', async () => {
  await loadLoops('slow', '2026-06-01T10:00:03Z', { laps: 3, slow: { from: 100, to: 900, extraSeconds: 40 } })
  await loadLoops('fast', '2026-06-01T10:00:00Z', { laps: 3 })
  const listed = `[...document.querySelectorAll('[data-spot]')].map((spot) => Number(spot.dataset.lostMs))`
  const shown = `${listed}.length + ' spots cost ' + (${listed}.reduce((a, b) => a + b, 0) / 1000).toFixed(1) + ' s'`
  const title = await rodney('text', '.losses h2')
  expect(title).toContain(await rodney('js', shown))
  expect(title).toContain('These 3 spots')
})

test('rides that cannot be compared open in Replay, with the reason', async () => {
  await load('rider-a')
  await load('rider-b')
  expect(await visibleParts()).toBe('clock slider dots')
  expect(await rodney('text', '[data-notice]')).toContain("rider-b can't be compared")
  expect(await rodney('js', `document.querySelector('[data-view=Losses]').checkVisibility()`)).toBe('false')
})

test('a stretch can be measured by typing, without dragging', async () => {
  await loadTwoRiders()
  await openView('Laps')
  const type = (label: string, meters: number) =>
    rodney(
      'js',
      `(() => {
        const box = document.querySelector('[aria-label="${label}"]')
        box.value = '${String(meters)}'
        box.dispatchEvent(new Event('change', { bubbles: true }))
      })()`,
    )
  await type('Measure from, in meters', 350)
  await type('Measure to, in meters', 550)
  expect(await rodney('text', '[data-selection]')).toMatch(/^3[45]\d–5[45]\d m \+(9\.[5-9]|10\.\d) s$/)
})

test('removing all rides returns to the first screen', async () => {
  await loadTwoRiders()
  await rodney('click', '[data-settings]')
  await rodney('click', '[data-start-over]')
  expect(await visibleParts()).toBe('')
  expect(await rodney('visible', '.intro')).toBe('true')
  await loadTwoRiders()
  expect(await visibleParts()).toBe('headline spots numbers')
})

const READABILITY_PROBLEMS = `(() => {
  const luminance = (rgb) => {
    const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const parse = (color) => (color.match(/[\\d.]+/g) ?? []).map(Number)
  const backdrop = (node) => {
    for (let at = node; at; at = at.parentElement) {
      const [r, g, b, a = 1] = parse(getComputedStyle(at).backgroundColor)
      if (a > 0.5) return [r, g, b]
    }
    return [255, 255, 255]
  }
  const problems = []
  const visible = [...document.querySelectorAll('body *')].filter(
    (node) => node.checkVisibility() && !node.closest('.leaflet-control-container, .visually-hidden, svg'),
  )
  for (const node of visible) {
    const name = node.className || node.tagName
    const text = [...node.childNodes].filter((child) => child.nodeType === 3).map((child) => child.data.trim()).join('')
    const style = getComputedStyle(node)
    if (text && parseFloat(style.fontSize) < 16) problems.push(name + ' text is ' + style.fontSize)
    if (text) {
      const [light, dark] = [parse(style.color).slice(0, 3), backdrop(node)].map(luminance).sort((a, b) => b - a)
      const contrast = (light + 0.05) / (dark + 0.05)
      if (contrast < 4.5) problems.push(name + ' contrast is ' + contrast.toFixed(1))
    }
    if (node.matches('button, select, summary, [type=number], [type=range], label:has([type=checkbox])')) {
      const { height } = node.getBoundingClientRect()
      if (height < 44) problems.push(name + ' is ' + height.toFixed(0) + ' px tall')
    }
  }
  return [...new Set(problems)].join('; ')
})()`

test('every view is readable: text from 16 px, controls from 44 px, contrast from 4.5', async () => {
  expect(await rodney('js', READABILITY_PROBLEMS)).toBe('')
  await loadTwoRiders()
  for (const view of ['Losses', 'Replay', 'Laps'] as const) {
    await openView(view)
    await rodney('waitidle')
    await rodney('screenshot', '-w', '1440', '-h', '860', `screenshots/view-${view}.png`)
    expect(`${view}: ${await rodney('js', READABILITY_PROBLEMS)}`).toBe(`${view}: `)
  }
  await rodney('click', '[data-settings]')
  await rodney('screenshot', '-w', '1440', '-h', '860', 'screenshots/view-Settings.png')
  expect(await rodney('js', READABILITY_PROBLEMS)).toBe('')
})

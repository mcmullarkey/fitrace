import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { load, rodney, startApp } from './browser.ts'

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
  await load('rider-c')
  await load('rider-a')
})

function riderCAfter(seconds: number): Promise<string> {
  return rodney(
    'js',
    `(() => {
      const slider = document.querySelector('[aria-label="Race time"]')
      slider.value = String(Number(slider.min) + ${String(seconds * 1000)})
      slider.dispatchEvent(new Event('input', { bubbles: true }))
      const dot = [...document.querySelectorAll('[data-dot]')].find((dot) => dot.ariaLabel.startsWith('rider-c'))
      const look = !dot ? 'no dot' : Number(getComputedStyle(dot).opacity) < 1 ? 'faded dot' : 'solid dot'
      return document.querySelector('[data-rider]').textContent + ', ' + look
    })()`,
  )
}

test('the path breaks at a 6 s hole but not at a 5 s one', async () => {
  const pieces = `[...document.querySelectorAll('.leaflet-overlay-pane path')].map((path) => path.getAttribute('d').split('M').length - 1).join(' ')`
  expect(await rodney('js', pieces)).toBe('2 1')
  await rodney('waitidle')
  await rodney('screenshot', '-w', '1200', '-h', '800', 'screenshots/slice-3-hole.png')
})

test('a rider has no dot inside a long hole, and a faded dot after the finish', async () => {
  expect(await riderCAfter(12)).toBe('rider-c · Live, solid dot')
  expect(await riderCAfter(23)).toBe('rider-c · No data, no dot')
  expect(await riderCAfter(26)).toBe('rider-c · Live, solid dot')
  expect(await riderCAfter(40)).toBe('rider-c · Finished, faded dot')
})

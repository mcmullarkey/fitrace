import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { load, rodney, startApp } from './browser.ts'
import { everySecondShuffled, expectedScreen, readRider, screensAt, utc } from './screens.ts'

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
  await load('rider-a')
})

const box = (rider: string) => `[aria-label="Offset for ${rider} in seconds"]`

async function openTiming(): Promise<void> {
  const isOpen = await rodney('js', `document.querySelector('dialog').open`)
  if (isOpen === 'false') await rodney('click', '[data-settings]')
}

async function typeOffset(rider: string, text: string): Promise<void> {
  await openTiming()
  await rodney('js', `document.querySelector('${box(rider)}').select()`)
  await rodney('input', box(rider), text)
}

function offsetShown(rider: string): Promise<string> {
  return rodney('js', `document.querySelector('${box(rider)}').value`)
}

test('typing +5 s shows that rider 5 s later at every slider position, and moves no one else', async () => {
  await load('rider-b')
  expect(await offsetShown('rider-b')).toBe('0')
  await typeOffset('rider-b', '5')
  const riders = [await readRider('rider-a', 0), await readRider('rider-b', 5)]
  const times = everySecondShuffled(utc('2026-06-01T10:00:00Z'), utc('2026-06-01T10:01:10Z'))
  expect(await rodney('js', `document.querySelector('[aria-label="Race time"]').max`)).toBe(String(Math.max(...times)))
  expect(await screensAt(times)).toEqual(times.map((time) => expectedScreen(riders, time)))
})

test('rides recorded together are suggested no offset', async () => {
  await load('rider-b')
  await openTiming()
  expect(await rodney('text', '[data-timing]')).toContain('Suggested 0: recorded at the same time as rider-a')
})

test('a ride from another time is suggested the offset that lines up the starts', async () => {
  await load('rider-d-next-week')
  expect(await offsetShown('rider-d-next-week')).toBe('-601200')
  await openTiming()
  expect(await rodney('text', '[data-timing]')).toContain('Suggested -601200: lines up its start with rider-a')
  const riders = [await readRider('rider-a', 0), await readRider('rider-d-next-week', -601_200)]
  const times = [utc('2026-06-01T10:00:00Z'), utc('2026-06-01T10:00:20Z')]
  expect(await screensAt(times)).toEqual(times.map((time) => expectedScreen(riders, time)))
  await rodney('waitidle')
  await rodney('screenshot', '-w', '1200', '-h', '800', 'screenshots/slice-4-offset.png')
})

test('one click returns to the suggestion', async () => {
  await load('rider-d-next-week')
  await typeOffset('rider-d-next-week', '-601190')
  expect(await offsetShown('rider-d-next-week')).toBe('-601190')
  await rodney('js', `[...document.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent === 'Use suggested').click()`)
  expect(await offsetShown('rider-d-next-week')).toBe('-601200')
})

test('an unfinished entry changes nothing, and leaving the box restores the offset in use', async () => {
  await typeOffset('rider-a', '7')
  await typeOffset('rider-a', '-')
  expect(await rodney('js', `document.querySelector('[aria-label="Race time"]').min`)).toBe(String(utc('2026-06-01T10:00:07Z')))
  await rodney('js', `document.querySelector('${box('rider-a')}').blur()`)
  expect(await offsetShown('rider-a')).toBe('7')
})

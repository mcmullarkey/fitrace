/** Reads the screen at chosen slider times, and predicts it from the ride files. */
import { readFile } from 'node:fs/promises'
import { positionAt } from '../../src/core/position.ts'
import { formatUtc, parseUtc } from '../../src/core/time.ts'
import type { Track } from '../../src/core/track.ts'
import { formatDegrees, millis, type Millis } from '../../src/core/units.ts'
import { readCsv } from '../../src/readers/csv.ts'
import { DOT_LABELS, rodney } from './browser.ts'

export type ExpectedRider = { name: string; track: Track; offsetSeconds: number }

export async function screensAt(times: readonly Millis[]): Promise<string[]> {
  const visit = `((times) => {
    const slider = document.querySelector('[aria-label="Race time"]')
    return times.map((time) => {
      slider.value = String(time)
      slider.dispatchEvent(new Event('input', { bubbles: true }))
      return [document.querySelector('[data-time]').textContent, ${DOT_LABELS}].filter(Boolean).join(' | ')
    }).join('\\n')
  })([${times.join(',')}])`
  return (await rodney('js', visit)).split('\n')
}

export function expectedScreen(riders: readonly ExpectedRider[], time: Millis): string {
  const dots = riders.flatMap(({ name, track, offsetSeconds }) => {
    const position = positionAt(track, millis(time - offsetSeconds * 1000))
    if (position.status === 'NotStarted' || position.status === 'Gap') return []
    const place = `${formatDegrees(position.lat)}, ${formatDegrees(position.lon)}`
    return [`${name}: ${position.status} at ${place}`]
  })
  return [formatUtc(time), ...dots].join(' | ')
}

export function everySecondShuffled(first: Millis, last: Millis): Millis[] {
  const count = (last - first) / 1000 + 1
  const times = Array.from({ length: count }, (_, i) => millis(first + ((i * 29) % count) * 1000))
  if (new Set(times).size !== count) throw new Error('29 must not divide the number of seconds')
  return times
}

export async function readRider(name: string, offsetSeconds: number): Promise<ExpectedRider> {
  const result = readCsv(await readFile(`tests/fixtures/${name}.csv`, 'utf8'))
  if (result.kind === 'refused') throw new Error(result.reason)
  return { name, track: result.track, offsetSeconds }
}

export function utc(text: string): Millis {
  const time = parseUtc(text)
  if (time === undefined) throw new Error(`${text} is not a UTC time`)
  return time
}

import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { positionAt } from '../../src/core/position.ts'
import { millis } from '../../src/core/units.ts'
import { anyTrack, track } from './tracks.ts'

const documented = track([0, 0, 0], [1, 10, -10], [2, 20, -20], [7, 70, -70], [13, 130, -130])

test.each([
  [-1, { status: 'NotStarted' }],
  [0, { status: 'Live', lat: 0, lon: 0 }],
  [1.5, { status: 'Live', lat: 15, lon: -15 }],
  [4, { status: 'Live', lat: 40, lon: -40 }],
  [7, { status: 'Live', lat: 70, lon: -70 }],
  [10, { status: 'Gap' }],
  [13, { status: 'Live', lat: 130, lon: -130 }],
  [14, { status: 'Finished', lat: 130, lon: -130 }],
])('the boundary table in docs/state-diagram.md holds at %s s', (seconds, expected) => {
  expect(positionAt(documented, millis(seconds * 1000))).toEqual(expected)
})

test('a hole of 5,000 ms is interpolated and one of 5,001 ms is a gap', () => {
  expect(positionAt(track([0, 0, 0], [5, 5, 5]), millis(1)).status).toBe('Live')
  expect(positionAt(track([0, 0, 0], [5.001, 5, 5]), millis(1)).status).toBe('Gap')
})

test('interpolation rounds toward negative infinity', () => {
  const position = positionAt(track([0, 0, 0], [1, 1, -1]), millis(500))
  expect(position).toEqual({ status: 'Live', lat: 0, lon: -1 })
})

test('P2: at a sample time the result is that sample', async () => {
  await fc.assert(
    fc.property(anyTrack, (samples) => {
      for (const { time, lat, lon } of samples) {
        expect(positionAt(samples, time)).toEqual({ status: 'Live', lat, lon })
      }
    }),
  )
})

test('P3 and P4: status follows the samples, and live points lie between neighbors', async () => {
  await fc.assert(
    fc.property(anyTrack, fc.integer({ min: -10, max: 75_000 }), (samples, ms) => {
      const position = positionAt(samples, millis(ms))
      const before = samples.findLast((sample) => sample.time <= ms)
      const after = samples.find((sample) => sample.time >= ms)
      if (before === undefined) expect(position.status).toBe('NotStarted')
      else if (after === undefined) expect(position.status).toBe('Finished')
      else if (after.time - before.time > 5_000) expect(position.status).toBe('Gap')
      else {
        if (position.status !== 'Live') throw new Error(`expected Live, got ${position.status}`)
        expect(isBetween(position.lat, before.lat, after.lat)).toBe(true)
        expect(isBetween(position.lon, before.lon, after.lon)).toBe(true)
      }
    }),
    { numRuns: 1_000 },
  )
})

function isBetween(value: number, a: number, b: number): boolean {
  return Math.min(a, b) <= value && value <= Math.max(a, b)
}

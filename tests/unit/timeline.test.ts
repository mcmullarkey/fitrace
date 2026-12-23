import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import type { Ride } from '../../src/core/ride.ts'
import { nearestIn, timelineOf } from '../../src/core/timeline.ts'
import { isTrack } from '../../src/core/track.ts'
import { latE7, lonE7, millis, seconds } from '../../src/core/units.ts'

function ride(...times: number[]): Ride {
  const samples = times.map((time) => ({ time: millis(time), lat: latE7(0), lon: lonE7(0) }))
  if (!isTrack(samples)) throw new Error('fixture is not a valid track')
  return { track: samples, offset: seconds(0) }
}

test('spans the earliest start to the latest finish, whichever ride has them', () => {
  expect(timelineOf([ride(5_000, 9_000), ride(2_000, 3_000)])).toEqual({ start: 2_000, end: 9_000 })
})

test('an offset moves that ride on the timeline', () => {
  const late = { ...ride(5_000, 9_000), offset: seconds(3) }
  expect(timelineOf([ride(6_000), late])).toEqual({ start: 6_000, end: 12_000 })
})

test('widens to whole seconds, including before 1970', () => {
  expect(timelineOf([ride(1_001, 2_001)])).toEqual({ start: 1_000, end: 3_000 })
  expect(timelineOf([ride(-1_001, -1)])).toEqual({ start: -2_000, end: 0 })
})

test('every sample is inside the timeline, which is less than 1 s wider at each end', async () => {
  const anyRide = fc
    .uniqueArray(fc.integer({ min: -100_000, max: 100_000 }), { minLength: 1, maxLength: 5 })
    .map((times) => ride(...times.sort((a, b) => a - b)))
  await fc.assert(
    fc.property(anyRide, fc.array(anyRide, { maxLength: 3 }), (first, rest) => {
      const { start, end } = timelineOf([first, ...rest])
      const times = [first, ...rest].flatMap(({ track }) => track.map(({ time }) => time))
      expect(Math.min(...times) - start).toBeGreaterThanOrEqual(0)
      expect(Math.min(...times) - start).toBeLessThan(1_000)
      expect(end - Math.max(...times)).toBeGreaterThanOrEqual(0)
      expect(end - Math.max(...times)).toBeLessThan(1_000)
      expect([Math.abs(start % 1_000), Math.abs(end % 1_000)]).toEqual([0, 0])
    }),
  )
})

test.each([
  [1_000, 2_000],
  [2_000, 2_000],
  [4_000, 4_000],
  [9_000, 9_000],
  [9_500, 9_000],
])('the nearest time to %i is %i', (time, nearest) => {
  expect(nearestIn(timelineOf([ride(2_000, 9_000)]), millis(time))).toBe(nearest)
})

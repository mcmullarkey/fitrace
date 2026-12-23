import { expect, test } from 'vitest'
import { courseOf, lapsOf } from '../../src/compare/course.ts'
import { liveGaps, progressOf, type Racer } from '../../src/compare/live-gap.ts'
import { averageOf, totalLost } from '../../src/compare/splits.ts'
import { millis } from '../../src/core/units.ts'
import { loopRide } from '../support/loops.ts'

const slow = { from: 400, to: 500, extraSeconds: 10 }
const fastRide = loopRide({ laps: 3 })
const slowRide = loopRide({ laps: 3, startMs: 3_000, slow })
const course = courseOf(fastRide)
if (!course) throw new Error('expected a course')
const fastLaps = lapsOf(course, fastRide)
const slowLaps = lapsOf(course, slowRide)
const fast: Racer = { progress: progressOf(fastLaps), offsetMs: 0 }
const slower: Racer = { progress: progressOf(slowLaps), offsetMs: 0 }

function behindAt(ms: number, racers = [slower, fast]): number {
  const [gap] = liveGaps(racers, millis(ms))
  if (gap?.kind !== 'Behind') throw new Error('expected the slower rider to be behind')
  return gap.by
}

test('the gap grows only where time is lost', () => {
  expect(Math.abs(behindAt(40_000) - 3_000)).toBeLessThan(300)
  expect(Math.abs(behindAt(100_000) - 13_000)).toBeLessThan(300)
  expect(Math.abs(behindAt(150_000) - 13_000)).toBeLessThan(300)
  expect(Math.abs(behindAt(260_000) - 23_000)).toBeLessThan(300)
})

test('L5: the gap at the finish is the head start plus the time lost on every lap', () => {
  const [a, b] = [slowLaps, fastLaps].map(([first, ...rest]) => {
    if (!first) throw new Error('expected laps')
    return averageOf([first, ...rest])
  })
  if (!a || !b) throw new Error('expected averages')
  const headStart = (slowLaps[0]?.start ?? 0) - (fastLaps[0]?.start ?? 0)
  expect(Math.abs(behindAt(900_000) - (headStart + 3 * totalLost(a, b)))).toBeLessThanOrEqual(6)
})

test('an offset moves the gap by exactly that much', () => {
  const later = { ...slower, offsetMs: 5_000 }
  expect(Math.abs(behindAt(900_000, [later, fast]) - behindAt(900_000) - 5_000)).toBeLessThanOrEqual(1)
})

test('there is no gap before the start line, or for a rider alone', () => {
  expect(liveGaps([slower, fast], millis(1_000))).toEqual([undefined, undefined])
  expect(liveGaps([fast], millis(60_000))).toEqual([undefined])
  expect(liveGaps([{ progress: undefined, offsetMs: 0 }, fast], millis(60_000))).toEqual([undefined, undefined])
})

test('offsetting both riders alike only delays the race', () => {
  const delayed = [slower, fast].map((racer) => ({ ...racer, offsetMs: 7_000 }))
  for (const ms of [20_000, 95_000, 210_000, 330_000]) {
    expect(Math.abs(behindAt(ms + 7_000, delayed) - behindAt(ms))).toBeLessThanOrEqual(1)
  }
})

test('delaying the leader closes the gap by that much, mid-race', () => {
  const delayedLeader = [slower, { ...fast, offsetMs: 1_000 }]
  expect(Math.abs(behindAt(95_000) - behindAt(95_000, delayedLeader) - 1_000)).toBeLessThanOrEqual(1)
})

test('progress counts each start line once and stops at a missing lap', () => {
  const pieces = course.points.length - 1
  expect(progressOf(slowLaps)?.passedAt).toHaveLength(3 * pieces + 1)
  const withoutSecond = slowLaps.filter((_, index) => index !== 1)
  expect(progressOf(withoutSecond)?.passedAt).toHaveLength(pieces + 1)
  expect(progressOf([])).toBeUndefined()
})

test('no gap is claimed where the rider was off course or unrecorded', () => {
  const progress = progressOf(slowLaps.map((lap) => ({ ...lap, isKnown: lap.isKnown.map(() => false) })))
  expect(liveGaps([{ progress, offsetMs: 0 }, fast], millis(95_000))).toEqual([undefined, { kind: 'Leader' }])
})

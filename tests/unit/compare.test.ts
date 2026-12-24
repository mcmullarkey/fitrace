import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { courseOf, lapsOf, type Course } from '../../src/compare/course.ts'
import { costliestSpots } from '../../src/compare/spots.ts'
import { averageOf, sectionsOf, totalLost, type Splits } from '../../src/compare/splits.ts'
import { isTrack, type Track } from '../../src/core/track.ts'
import { millis } from '../../src/core/units.ts'
import { LOOP_METERS, loopRide } from '../support/loops.ts'
import { track } from './tracks.ts'

const slow = { from: 400, to: 500, extraSeconds: 10 }

function courseFrom(ride: Track): Course {
  const course = courseOf(ride)
  if (!course) throw new Error('expected a course')
  return course
}

function average(laps: readonly Splits[]): Splits {
  const [first, ...rest] = laps
  if (!first) throw new Error('expected laps')
  return averageOf([first, ...rest])
}

function shifted(ride: Track, ms: number): Track {
  const later = ride.map((sample) => ({ ...sample, time: millis(sample.time + ms) }))
  if (!isTrack(later)) throw new Error('shifting must keep a track valid')
  return later
}

test.each([
  ['exactly at the line', {}],
  ['with GPS noise', { noiseMeters: 2 }],
  ['after standing at the line', { standingSeconds: 40 }],
  ['after standing with GPS wander', { standingSeconds: 40, noiseMeters: 2 }],
  ['and ends with a lap backwards', { backwardsMeters: 1_400 }],
  ['from part-way round', { startMeters: 300 }],
  ['stopping just past the line', { metersPastFinish: 10 }],
])('finds three laps when the ride starts %s', (_name, options) => {
  const ride = loopRide({ laps: 3, ...options })
  const course = courseFrom(ride)
  expect(course.kind).toBe('Loop')
  expect(Math.abs(course.length - LOOP_METERS)).toBeLessThan(40)
  const laps = lapsOf(course, ride)
  expect(laps.length).toBe('startMeters' in options ? 2 : 3)
  for (const { ms } of laps) expect(Math.abs((ms.at(-1) ?? 0) - 150_000)).toBeLessThan(1_500)
})

test.each([12, 20, 33, 47, 60, 90])('GPS wander while standing %i s does not count as riding', (standingSeconds) => {
  const wandering = loopRide({ laps: 2, standingSeconds, noiseMeters: 1.5 })
  const clean = loopRide({ laps: 2 })
  for (const course of [courseFrom(wandering), courseFrom(clean)]) {
    expect(Math.abs(course.length - LOOP_METERS)).toBeLessThan(40)
    const laps = lapsOf(course, wandering)
    expect(laps).toHaveLength(2)
    for (const { ms } of laps) expect(Math.abs((ms.at(-1) ?? 0) - 150_000)).toBeLessThan(1_500)
  }
})

test('time lost is found where it happened, and nowhere else', () => {
  const theirs = loopRide({ laps: 3, noiseMeters: 1.5 })
  const mine = loopRide({ laps: 4, noiseMeters: 1.5, startMeters: -10, slow })
  const course = courseFrom(theirs)
  const [a, b] = [average(lapsOf(course, mine)), average(lapsOf(course, theirs))]
  expect(Math.abs(totalLost(a, b) - 10_000)).toBeLessThan(500)
  sectionsOf(a, b, 12).forEach(({ lost, isKnown }, index) => {
    expect(isKnown).toBe(true)
    expect(Math.abs(lost - (index === 4 ? 10_000 : 0))).toBeLessThan(1_000)
  })
})

test('the result does not depend on when either ride happened', () => {
  const theirs = loopRide({ laps: 2, noiseMeters: 1.5 })
  const mine = loopRide({ laps: 2, noiseMeters: 1.5, slow })
  const course = courseFrom(theirs)
  const splits = (ride: Track) => lapsOf(course, ride).map(({ ms, isKnown }) => ({ ms, isKnown }))
  expect(splits(shifted(mine, 86_400_000 * 30))).toEqual(splits(mine))
})

test('a detour is marked as unknown, and the rest still compares', () => {
  const ride = loopRide({ laps: 2 })
  const course = courseFrom(ride)
  const detour = ride.map((sample, index) =>
    index >= 60 && index < 70 ? { ...sample, lat: track([0, sample.lat + 9_000, 0])[0].lat } : sample,
  )
  if (!isTrack(detour)) throw new Error('a detour must keep a track valid')
  const [first] = lapsOf(course, detour)
  const unknown = first?.isKnown.filter((known) => !known).length ?? 0
  expect(unknown).toBeGreaterThan(5)
  expect(unknown).toBeLessThan(40)
})

test('a stretch with no recording is marked as unknown', () => {
  const ride = loopRide({ laps: 2 })
  const course = courseFrom(ride)
  const withHole = ride.filter((_, index) => index < 60 || index >= 68)
  if (!isTrack(withHole)) throw new Error('a hole must keep a track valid')
  const [first, second] = lapsOf(course, withHole)
  const unknown = first?.isKnown.flatMap((known, index) => (known ? [] : [index * 5])) ?? []
  expect(Math.min(...unknown)).toBeGreaterThan(455)
  expect(Math.max(...unknown)).toBeLessThan(560)
  expect(unknown.length).toBeGreaterThan(8)
  expect(second?.isKnown.every(Boolean)).toBe(true)
})

test('a one-way ride compares as a whole', () => {
  const oneWay = loopRide({ laps: 0, metersPastFinish: 700 })
  const course = courseFrom(oneWay)
  expect(course.kind).toBe('OneWay')
  expect(lapsOf(course, oneWay)).toHaveLength(1)
  expect(lapsOf(course, loopRide({ laps: 0, metersPastFinish: 700, slow }))).toHaveLength(1)
})

test('standing still is not a loop or a course', () => {
  expect(courseOf(track([0, 0, 0], [1, 0, 0], [500, 100, 100]))).toBeUndefined()
})

const anySplits = (points: number) =>
  fc
    .array(fc.integer({ min: 0, max: 5_000 }), { minLength: points, maxLength: points })
    .map((steps): Splits => {
      let sum = 0
      const ms = [0, ...steps.map((step) => (sum += step))].map(millis)
      return { ms, isKnown: steps.map((step) => step % 7 !== 0) }
    })

const anyComparison = fc.integer({ min: 1, max: 60 }).chain((points) =>
  fc.record({
    mine: fc.array(anySplits(points), { minLength: 1, maxLength: 4 }).map(average),
    theirs: fc.array(anySplits(points), { minLength: 1, maxLength: 4 }).map(average),
    count: fc.integer({ min: 1, max: points }),
  }),
)

test('an average of equal laps is that lap, and any average lies between its laps', async () => {
  const anyLaps = fc.integer({ min: 1, max: 20 }).chain((points) => fc.tuple(anySplits(points), anySplits(points)))
  await fc.assert(
    fc.property(anyLaps, ([a, b]) => {
      expect(averageOf([a])).toEqual(a)
      expect(averageOf([a, a, a])).toEqual(a)
      averageOf([a, b]).ms.forEach((ms, index) => {
        const pair = [a, b].map((lap) => lap.ms[index] ?? NaN)
        expect(ms).toBeGreaterThanOrEqual(Math.min(...pair))
        expect(ms).toBeLessThanOrEqual(Math.max(...pair))
      })
    }),
  )
})

test('L1: section losses add up exactly to the total', async () => {
  await fc.assert(
    fc.property(anyComparison, ({ mine, theirs, count }) => {
      const sum = sectionsOf(mine, theirs, count).reduce((total, { lost }) => total + lost, 0)
      expect(sum).toBe(totalLost(mine, theirs))
    }),
  )
})

test('L6: sections run from start to finish without gaps, differ by at most one step, and each holds its own loss', async () => {
  await fc.assert(
    fc.property(anyComparison, ({ mine, theirs, count }) => {
      const sections = sectionsOf(mine, theirs, count)
      expect(sections).toHaveLength(count)
      expect([0, ...sections.map(({ to }) => to)]).toEqual([...sections.map(({ from }) => from), mine.ms.length - 1])
      const lengths = sections.map(({ from, to }) => to - from)
      expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(1)
      for (const { from, to, lost } of sections) {
        const [a, b] = [mine, theirs].map(({ ms }) => (ms[to] ?? NaN) - (ms[from] ?? NaN))
        expect(lost).toBe((a ?? NaN) - (b ?? NaN))
      }
    }),
  )
})

test('L7: a section is known only if both sides are known all the way through', async () => {
  await fc.assert(
    fc.property(anyComparison, ({ mine, theirs, count }) => {
      for (const { from, to, isKnown } of sectionsOf(mine, theirs, count)) {
        const pieces = [mine, theirs].flatMap((side) => side.isKnown.slice(from, to))
        expect(isKnown).toBe(!pieces.includes(false))
      }
    }),
  )
})

test('an average is known only where every lap is', () => {
  const lap = (...isKnown: boolean[]): Splits => ({ ms: [0, 1, 2, 3].map(millis), isKnown })
  expect(averageOf([lap(true, true, false), lap(true, false, false)]).isKnown).toEqual([true, false, false])
})

test('L2: swapping the riders turns every loss into an equal gain', async () => {
  await fc.assert(
    fc.property(anyComparison, ({ mine, theirs, count }) => {
      const forward = sectionsOf(mine, theirs, count).map(({ lost }) => lost)
      const back = sectionsOf(theirs, mine, count).map(({ lost }) => millis(0 - lost))
      expect(forward).toEqual(back)
    }),
  )
})

test('L3: nobody loses time to themselves', async () => {
  await fc.assert(
    fc.property(anyComparison, ({ mine, count }) => {
      expect(sectionsOf(mine, mine, count).every(({ lost }) => lost === 0)).toBe(true)
    }),
  )
})

test('the costliest spots are ranked, do not overlap, and find a loss that straddles blocks', async () => {
  const straddling = { ms: [0, 0, 0, 5_000, 10_000, 10_000, 10_000].map(millis), isKnown: Array<boolean>(6).fill(true) }
  const even = { ...straddling, ms: straddling.ms.map(() => millis(0)) }
  expect(costliestSpots(straddling, even, 2, 5)).toEqual([{ from: 2, to: 4, lost: 10_000, isKnown: true }])
  await fc.assert(
    fc.property(anyComparison, ({ mine, theirs, count }) => {
      const spots = costliestSpots(mine, theirs, count, 5)
      expect(spots.every(({ isKnown }) => isKnown)).toBe(true)
      expect(spots.map(({ lost }) => lost)).toEqual(spots.map(({ lost }) => lost).sort((a, b) => b - a))
      const byPlace = [...spots].sort((a, b) => a.from - b.from)
      byPlace.slice(1).forEach((spot, i) => { expect(spot.from).toBeGreaterThanOrEqual(byPlace[i]?.to ?? 0) })
    }),
  )
})

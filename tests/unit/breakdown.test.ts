import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { analyze, measure } from '../../src/app/comparison.ts'
import { partsOf } from '../../src/compare/breakdown.ts'
import { sectionBetween, type Splits } from '../../src/compare/splits.ts'
import { millis, seconds } from '../../src/core/units.ts'
import { loopRide, type LoopRide } from '../support/loops.ts'

const splits = (steps: readonly number[]): Splits => {
  let sum = 0
  return { ms: [0, ...steps.map((step) => (sum += step))].map(millis), isKnown: steps.map(() => true) }
}

const anyStretch = fc.integer({ min: 1, max: 60 }).chain((pieces) => {
  const steps = fc.array(fc.integer({ min: 0, max: 5_000 }), { minLength: pieces, maxLength: pieces }).map(splits)
  return fc.record({
    mine: steps,
    theirs: steps,
    smallest: fc.integer({ min: 1, max: 4 }),
    ends: fc.uniqueArray(fc.integer({ min: 0, max: pieces }), { minLength: 2, maxLength: 2 }),
  })
})

test('parts cover the stretch exactly, and their shares add up to 100% of what was lost', async () => {
  await fc.assert(
    fc.property(anyStretch, ({ mine, theirs, smallest, ends }) => {
      const whole = sectionBetween(mine, theirs, Math.min(...ends), Math.max(...ends))
      const parts = partsOf(mine, theirs, whole, smallest)
      expect(parts.length).toBeLessThanOrEqual(8)
      expect([whole.from, ...parts.map(({ to }) => to)]).toEqual([...parts.map(({ from }) => from), whole.to])
      expect(parts.reduce((total, { lost }) => total + lost, 0)).toBe(whole.lost)
      if (parts.length > 1) for (const { from, to } of parts) expect(to - from).toBeGreaterThanOrEqual(smallest)
      const shares = parts.reduce((total, { share }) => total + share, 0)
      expect(shares).toBe(parts.some(({ lost }) => (whole.lost < 0 ? lost < 0 : lost > 0)) ? 100 : 0)
      for (const { lost, share } of parts) {
        if (whole.lost < 0 ? lost >= 0 : lost <= 0) expect(share).toBe(0)
      }
    }),
  )
})

test('a part that lost more never shows a smaller share', async () => {
  await fc.assert(
    fc.property(anyStretch, ({ mine, theirs, smallest, ends }) => {
      const whole = sectionBetween(mine, theirs, Math.min(...ends), Math.max(...ends))
      const direction = whole.lost < 0 ? -1 : 1
      const shares = [...partsOf(mine, theirs, whole, smallest)]
        .sort((a, b) => direction * (a.lost - b.lost))
        .map(({ share }) => share)
      expect(shares).toEqual([...shares].sort((a, b) => a - b))
    }),
  )
})

test('a stretch that is partly unknown has no breakdown', () => {
  const mine = { ...splits([1_000, 1_000]), isKnown: [true, false] }
  const theirs = splits([0, 0])
  expect(partsOf(mine, theirs, sectionBetween(mine, theirs, 0, 2), 1)).toEqual([])
})

function measured(options: Partial<LoopRide>, from: number, to: number) {
  const rider = (name: string, extra: Partial<LoopRide>) => ({
    name,
    track: loopRide({ laps: 3, noiseMeters: 1.5, ...extra }),
    offset: seconds(0),
  })
  const analysis = analyze([rider('fast', {}), rider('slow', options)])
  if (!analysis) throw new Error('expected a course')
  const pointAt = (meters: number) => Math.round((meters / analysis.course.length) * (analysis.course.points.length - 1))
  const stretch = measure(analysis, { mine: '1', theirs: '0' }, { from: pointAt(from), to: pointAt(to) })
  if (!stretch) throw new Error('expected a measurement')
  return stretch
}

test('a stop inside a slow stretch stands out, at the place it happened', () => {
  const slow = { from: 400, to: 500, extraSeconds: 5 }
  const { parts } = measured({ slow, incident: { at: 450, seconds: 20, isRecorded: true } }, 400, 500)
  const hot = parts.filter(({ isHot }) => isHot)
  expect(hot.length).toBeGreaterThan(0)
  expect(hot.length).toBeLessThanOrEqual(2)
  expect(hot.reduce((total, { share }) => total + share, 0)).toBeGreaterThan(50)
  for (const { fromMeters, toMeters } of hot) {
    expect(fromMeters).toBeGreaterThan(420)
    expect(toMeters).toBeLessThan(480)
  }
})

test('nothing stands out in a stretch that lost time evenly', () => {
  const { parts, msPer100m } = measured({ slow: { from: 300, to: 700, extraSeconds: 40 } }, 320, 680)
  expect(parts.length).toBe(8)
  expect(parts.filter(({ isHot }) => isHot)).toEqual([])
  expect(Math.abs(msPer100m - 10_000)).toBeLessThan(500)
})

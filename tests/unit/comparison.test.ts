import { expect, test } from 'vitest'
import { analyze, comparisonScene, measure } from '../../src/app/comparison.ts'
import { isTrack, type Track } from '../../src/core/track.ts'
import { latE7, lonE7, millis, seconds } from '../../src/core/units.ts'
import { loopRide, type Incident } from '../support/loops.ts'

const pair = { mine: '1', theirs: '0' }

function compared(theirs: Track, mine: Track) {
  const rider = (name: string, track: Track) => ({ name, track, offset: seconds(0) })
  const analysis = analyze([rider('fast', theirs), rider('slow', mine)])
  const result = analysis && comparisonScene(analysis, pair).result
  if (!result) throw new Error('expected a comparison')
  const pointAt = (meters: number) => Math.round((meters / result.meters) * (result.gap.length - 1))
  return {
    ...result,
    measured: (from: number, to: number) => measure(analysis, pair, { from: pointAt(from), to: pointAt(to) }),
  }
}

const withIncident = (incident: Incident) => compared(loopRide({ laps: 2 }), loopRide({ laps: 2, incident }))

function expectAbout(ms: number | undefined, expected: number): void {
  expect(Math.abs((ms ?? NaN) - expected)).toBeLessThan(1_000)
}

test('time spent on a recorded detour is unknown, even when it returns to the same spot', () => {
  const { lost, spots, lostInUnknown, measured } = withIncident({ at: 400, seconds: 24, isRecorded: true, metersOff: 96 })
  expectAbout(lost, 24_000)
  expectAbout(lostInUnknown, 24_000)
  expect(spots).toEqual([])
  expect(measured(350, 450)?.isKnown).toBe(false)
  expect(measured(500, 1_100)?.isKnown).toBe(true)
})

test('a part of the course that the other rider skipped is unknown', () => {
  const incident = { at: 400, seconds: 20, isRecorded: true, metersOff: 80 }
  const { measured } = compared(loopRide({ laps: 2, incident }), loopRide({ laps: 2 }))
  expect(measured(460, 500)?.isKnown).toBe(false)
  expect(measured(100, 300)?.isKnown).toBe(true)
})

test.each([12, 20, 36, 44])('time lost during a silence that moved on %i m is never a known spot', (metersOn) => {
  for (let at = 200; at <= 1_000; at += 40) {
    const { spots, lostInUnknown } = withIncident({ at, seconds: 60, isRecorded: false, metersOn })
    expect(spots).toEqual([])
    expectAbout(lostInUnknown, 60_000 - metersOn * 125)
  }
})

test.each([50_000, 50_020])('on a 100 km ride, a silence between two course points at %i m is unknown', (at) => {
  const straight = (silentSeconds: number) => {
    const samples = Array.from({ length: 5_001 }, (_, index) => ({
      time: millis(index * 1_000 + (index * 20 > at ? silentSeconds * 1_000 : 0)),
      lat: latE7(Math.round((index * 20 * 10_000_000) / 111_320)),
      lon: lonE7(0),
    }))
    if (!isTrack(samples)) throw new Error('expected a valid track')
    return samples
  }
  const { lost, spots, lostInUnknown } = compared(straight(0), straight(300))
  expectAbout(lost, 300_000)
  expect(spots).toEqual([])
  expectAbout(lostInUnknown, 300_000)
})

test('a recorder paused during a stop still shows where the time was lost', () => {
  const { spots, lostInUnknown } = withIncident({ at: 400, seconds: 60, isRecorded: false })
  expect(spots).toHaveLength(1)
  expectAbout(spots[0]?.lost, 60_000)
  expect(lostInUnknown).toBe(0)
})

test.each([200, 400, 704, 1_000, 1_160])('a stop at %i m is listed at that place', (at) => {
  const [spot] = withIncident({ at, seconds: 30, isRecorded: true }).spots
  expectAbout(spot?.lost, 30_000)
  expect(Math.abs((spot?.fromMeters ?? NaN) - at)).toBeLessThanOrEqual(15)
  expect(Math.abs((spot?.toMeters ?? NaN) - at)).toBeLessThanOrEqual(15)
})

test('the colored course shows a loss as a loss, at the place it happened', () => {
  const slow = { from: 400, to: 500, extraSeconds: 10 }
  const { stretches } = compared(loopRide({ laps: 2 }), loopRide({ laps: 2, slow }))
  const costly = stretches.filter(({ lost }) => Math.abs(lost) > 1_000)
  expectAbout(costly.reduce((total, { lost }) => total + lost, 0), 10_000)
  for (const { lost, fromMeters, toMeters } of costly) {
    expect(lost).toBeGreaterThan(0)
    expect(fromMeters).toBeGreaterThan(360)
    expect(toMeters).toBeLessThan(540)
  }
})

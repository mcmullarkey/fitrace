import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { positionAt } from '../../src/core/position.ts'
import { linesUntil, ridePositionAt, suggestOffset } from '../../src/core/ride.ts'
import { isTrack } from '../../src/core/track.ts'
import { millis, parseSeconds, seconds } from '../../src/core/units.ts'
import { anyTrack, track } from './tracks.ts'

test('a rider offset by +5 s reaches each point 5 s later', () => {
  const ride = { track: track([0, 0, 0], [1, 10, 10]), offset: seconds(5) }
  expect(ridePositionAt(ride, millis(4_999)).status).toBe('NotStarted')
  expect(ridePositionAt(ride, millis(6_000))).toEqual({ status: 'Live', lat: 10, lon: 10 })
})

test('P5: an offset is the same as recording every sample that much later', async () => {
  const anyOffset = fc.integer({ min: -100, max: 100 })
  const anyTime = fc.integer({ min: -110_000, max: 180_000 })
  await fc.assert(
    fc.property(anyTrack, anyOffset, anyTime, (original, offset, ms) => {
      const later = original.map((s) => ({ ...s, time: millis(s.time + offset * 1_000) }))
      if (!isTrack(later)) throw new Error('shifting must keep a track valid')
      const shown = ridePositionAt({ track: original, offset: seconds(offset) }, millis(ms))
      expect(shown).toEqual(positionAt(later, millis(ms)))
    }),
  )
})

test('drawing as ridden shows only what was ridden so far, up to the rider', () => {
  const ride = { track: track([0, 0, 0], [2, 20, 20], [10, 50, 50], [12, 70, 70]), offset: seconds(5) }
  const drawn = (atSeconds: number) => linesUntil(ride, millis(atSeconds * 1_000)).map((line) => line.map(({ lat }) => Number(lat)))
  expect(drawn(4)).toEqual([])
  expect(drawn(6)).toEqual([[0, 10]])
  expect(drawn(11)).toEqual([[0, 20]])
  expect(drawn(16)).toEqual([[0, 20], [50, 60]])
  expect(drawn(99)).toEqual([[0, 20], [50, 70]])
})

test.each([
  ['overlapping', [5, 20], 0, 'RecordedTogether'],
  ['starting as the other finishes', [10, 20], 0, 'RecordedTogether'],
  ['finishing as the other starts', [-5, 0], 0, 'RecordedTogether'],
  ['later', [11, 20], -11, 'StartsLinedUp'],
  ['earlier', [-30, -1], 30, 'StartsLinedUp'],
  ['later by a fraction', [11.4, 20], -11, 'StartsLinedUp'],
])('suggestion for a ride that is %s', (_name, [start = 0, end = 0], offset, reason) => {
  const reference = track([0, 0, 0], [10, 0, 0])
  expect(suggestOffset(track([start, 0, 0], [end, 0, 0]), reference)).toEqual({ offset, reason })
})

test('a suggestion is 0, or brings the starts within half a second', async () => {
  await fc.assert(
    fc.property(anyTrack, anyTrack, fc.integer({ min: -500, max: 500 }), (a, b, shift) => {
      const moved = b.map((s) => ({ ...s, time: millis(s.time + shift * 1_000) }))
      if (!isTrack(moved)) throw new Error('shifting must keep a track valid')
      const { offset, reason } = suggestOffset(moved, a)
      const gapBetweenStarts = Math.abs(moved[0].time + offset * 1_000 - a[0].time)
      if (reason === 'StartsLinedUp') expect(gapBetweenStarts).toBeLessThanOrEqual(500)
      else expect(offset).toBe(0)
    }),
  )
})

test.each([
  ['5', 5],
  ['+5', 5],
  ['-3', -3],
  ['-0', 0],
  ['', undefined],
  ['-', undefined],
  ['1.5', undefined],
  ['1e3', undefined],
  ['9999999999999', undefined],
])('the typed offset %j reads as %s', (text, expected) => {
  expect(parseSeconds(text)).toBe(expected)
})

import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { positionAt, unbrokenStretches } from '../../src/core/position.ts'
import { millis } from '../../src/core/units.ts'
import { anyTrack, track } from './tracks.ts'

test('breaks at 5,001 ms but not at 5,000 ms', () => {
  const ride = track([0, 0, 0], [5, 1, 1], [10.001, 2, 2], [11, 3, 3])
  expect(unbrokenStretches(ride)).toEqual([ride.slice(0, 2), ride.slice(2)])
})

test('a lone sample between long holes is its own stretch', () => {
  expect(unbrokenStretches(track([0, 0, 0], [9, 1, 1], [18, 2, 2])).map(({ length }) => length)).toEqual([1, 1, 1])
})

test('stretches keep every sample in order', async () => {
  await fc.assert(
    fc.property(anyTrack, (ride) => {
      expect(unbrokenStretches(ride).flat()).toEqual([...ride])
    }),
  )
})

test('neighbors are joined exactly when the rider is Live between them', async () => {
  await fc.assert(
    fc.property(anyTrack, (ride) => {
      const starts = new Set(unbrokenStretches(ride).map(([first]) => first))
      ride.slice(1).forEach((sample) => {
        const isLiveJustBefore = positionAt(ride, millis(sample.time - 1)).status === 'Live'
        const hasTimeBetween = !ride.some(({ time }) => time === sample.time - 1)
        if (hasTimeBetween) expect(starts.has(sample)).toBe(!isLiveJustBefore)
        else expect(starts.has(sample)).toBe(false)
      })
    }),
  )
})

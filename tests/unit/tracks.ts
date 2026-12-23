/** Builds valid tracks for tests, by hand or at random. */
import * as fc from 'fast-check'
import { isTrack, type Sample, type Track } from '../../src/core/track.ts'
import { latE7, lonE7, millis } from '../../src/core/units.ts'

export function track(...rows: [seconds: number, lat: number, lon: number][]): Track {
  const samples = rows.map(([s, lat, lon]) => ({
    time: millis(s * 1000),
    lat: latE7(lat),
    lon: lonE7(lon),
  }))
  if (!isTrack(samples)) throw new Error('fixture is not a valid track')
  return samples
}

export const anyTrack = fc
  .array(
    fc.record({
      step: fc.oneof(fc.integer({ min: 1, max: 6_000 }), fc.constantFrom(5_000, 5_001)),
      lat: fc.integer({ min: -900_000_000, max: 900_000_000 }),
      lon: fc.integer({ min: -1_800_000_000, max: 1_800_000_000 }),
    }),
    { minLength: 1, maxLength: 12 },
  )
  .map((rows) => {
    let time = 0
    return rows.map(({ step, lat, lon }): Sample => {
      time += step
      return { time: millis(time), lat: latE7(lat), lon: lonE7(lon) }
    })
  })
  .filter((samples) => isTrack(samples))

/** Where a rider was at a given time, or why that is unknown. */
import type { Sample, Track } from './track.ts'
import { latE7, lonE7, type LatE7, type LonE7, type Millis } from './units.ts'

export type Position =
  | { readonly status: 'NotStarted' }
  | { readonly status: 'Live'; readonly lat: LatE7; readonly lon: LonE7 }
  | { readonly status: 'Gap' }
  | { readonly status: 'Finished'; readonly lat: LatE7; readonly lon: LonE7 }

export const LONGEST_INTERPOLATED_HOLE_MS = 5_000

export function positionAt(track: Track, time: Millis): Position {
  let [before] = track
  if (time < before.time) return { status: 'NotStarted' }
  for (const after of track) {
    if (time < after.time) return betweenSamples(before, after, time)
    before = after
  }
  return { status: time === before.time ? 'Live' : 'Finished', lat: before.lat, lon: before.lon }
}

function betweenSamples(a: Sample, b: Sample, time: Millis): Position {
  if (time === a.time) return { status: 'Live', lat: a.lat, lon: a.lon }
  const hole = b.time - a.time
  if (hole > LONGEST_INTERPOLATED_HOLE_MS) return { status: 'Gap' }
  const along = (from: number, to: number) =>
    from + floorDivide((to - from) * (time - a.time), hole)
  return { status: 'Live', lat: latE7(along(a.lat, b.lat)), lon: lonE7(along(a.lon, b.lon)) }
}

function floorDivide(dividend: number, divisor: number): number {
  const remainder = ((dividend % divisor) + divisor) % divisor
  return (dividend - remainder) / divisor
}

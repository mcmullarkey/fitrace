/** Where a rider was at a given time, or why that is unknown, and which samples join up. */
import type { Sample, Track } from './track.ts'
import { latE7, lonE7, type LatE7, type LonE7, type Millis } from './units.ts'

export type Position =
  | { readonly status: 'NotStarted' }
  | { readonly status: 'Live'; readonly lat: LatE7; readonly lon: LonE7 }
  | { readonly status: 'Gap' }
  | { readonly status: 'Finished'; readonly lat: LatE7; readonly lon: LonE7 }

export const LONGEST_INTERPOLATED_HOLE_MS = 5_000

export type Stretch = readonly [Sample, ...Sample[]]

export function unbrokenStretches(track: Track): readonly Stretch[] {
  const [first, ...rest] = track
  let current: [Sample, ...Sample[]] = [first]
  let previous = first
  const stretches = [current]
  for (const sample of rest) {
    if (isLongHole(previous, sample)) {
      current = [sample]
      stretches.push(current)
    } else current.push(sample)
    previous = sample
  }
  return stretches
}

export function isLongHole(a: Sample, b: Sample): boolean {
  //@ verify
  return b.time - a.time > LONGEST_INTERPOLATED_HOLE_MS
}

function floorDivide(dividend: number, divisor: number): number {
  //@ verify
  //@ requires divisor > 0
  return Math.floor(dividend / divisor)
}

function betweenSamples(a: Sample, b: Sample, time: Millis): Position {
  //@ verify
  //@ requires a.time <= time && time < b.time
  //@ ensures \result === betweenSamples(a, b, time)
  if (time === a.time) return { status: 'Live', lat: a.lat, lon: a.lon }
  if (isLongHole(a, b)) return { status: 'Gap' }
  const along = (from: number, to: number) =>
    from + floorDivide((to - from) * (time - a.time), b.time - a.time)
  return { status: 'Live', lat: latE7(along(a.lat, b.lat)), lon: lonE7(along(a.lon, b.lon)) }
}

export function positionAt(track: Track, time: Millis): Position {
  //@ verify
  //@ requires track.length > 0
  //@ requires forall(i: nat, forall(j: nat, i < j && j < track.length ==> track[i].time < track[j].time))
  //@ ensures time < track[0].time ==> \result.status === 'NotStarted'
  //@ ensures forall(i: nat, i + 1 < track.length && track[i].time <= time && time < track[i + 1].time ==> \result === betweenSamples(track[i], track[i + 1], time))
  //@ ensures time === track[track.length - 1].time ==> \result === { status: 'Live', lat: track[track.length - 1].lat, lon: track[track.length - 1].lon }
  //@ ensures time > track[track.length - 1].time ==> \result === { status: 'Finished', lat: track[track.length - 1].lat, lon: track[track.length - 1].lon }
  let before = track[0]
  if (time < before.time) return { status: 'NotStarted' }
  for (const after of track) {
    //@ invariant before.time <= time
    //@ invariant _after_idx === 0 ==> before === track[0]
    //@ invariant _after_idx > 0 ==> before === track[_after_idx - 1]
    //@ done_with true
    if (time < after.time) return betweenSamples(before, after, time)
    before = after
  }
  if (time === before.time) return { status: 'Live', lat: before.lat, lon: before.lon }
  return { status: 'Finished', lat: before.lat, lon: before.lon }
}

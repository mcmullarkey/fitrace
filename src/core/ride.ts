/** A track placed on the shared timeline by an offset, and the offset the recordings suggest. */
import { positionAt, unbrokenStretches, type Position } from './position.ts'
import type { Sample, Track } from './track.ts'
import { millis, seconds, type Millis, type Seconds } from './units.ts'

export type Ride = { readonly track: Track; readonly offset: Seconds }

export type Suggestion = {
  readonly offset: Seconds
  readonly reason: 'RecordedTogether' | 'StartsLinedUp'
}

export function ridePositionAt({ track, offset }: Ride, time: Millis): Position {
  return positionAt(track, millis(time - offset * 1_000))
}

export type Line = readonly Pick<Sample, 'lat' | 'lon'>[]

export function linesUntil(ride: Ride, time: Millis): readonly Line[] {
  const position = ridePositionAt(ride, time)
  const reached = unbrokenStretches(ride.track)
    .map((stretch) => stretch.filter((sample) => sample.time + ride.offset * 1_000 <= time))
    .filter(({ length }) => length > 0)
  const tip = position.status === 'Live' ? [position] : []
  return reached.map((line, index) => (index === reached.length - 1 ? [...line, ...tip] : line))
}

export function shownSpan({ track, offset }: Ride): { start: Millis; end: Millis } {
  return {
    start: millis(track[0].time + offset * 1_000),
    end: millis(lastTime(track) + offset * 1_000),
  }
}

export function suggestOffset(track: Track, reference: Track): Suggestion {
  const overlaps = track[0].time <= lastTime(reference) && reference[0].time <= lastTime(track)
  if (overlaps) return { offset: seconds(0), reason: 'RecordedTogether' }
  const betweenStarts = (reference[0].time - track[0].time) / 1_000
  return { offset: seconds(Math.round(betweenStarts)), reason: 'StartsLinedUp' }
}

function lastTime(track: Track): Millis {
  return (track.at(-1) ?? track[0]).time
}

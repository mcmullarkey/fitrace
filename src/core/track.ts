/** Recorded samples, and the track type that guarantees property P1. */
import type { LatE7, LonE7, Millis } from './units.ts'

export type Sample = { readonly time: Millis; readonly lat: LatE7; readonly lon: LonE7 }

declare const valid: unique symbol
export type Track = readonly [Sample, ...Sample[]] & { readonly [valid]: true }

const HALF_TURN_E7 = 1_800_000_000

export function isTrack(samples: readonly Sample[]): samples is Track {
  return (
    samples.length > 0 &&
    everyNeighbor(samples, (a, b) => a.time < b.time) &&
    !crosses180(samples)
  )
}

export function crosses180(samples: readonly Sample[]): boolean {
  return !everyNeighbor(samples, (a, b) => Math.abs(b.lon - a.lon) <= HALF_TURN_E7)
}

export function latestStart(tracks: readonly [Track, ...Track[]]): Millis {
  return tracks.map(([first]) => first.time).reduce((a, b) => (a > b ? a : b))
}

function everyNeighbor(
  samples: readonly Sample[],
  holds: (a: Sample, b: Sample) => boolean,
): boolean {
  return samples.every((sample, index) => {
    const next = samples[index + 1]
    return next === undefined || holds(sample, next)
  })
}

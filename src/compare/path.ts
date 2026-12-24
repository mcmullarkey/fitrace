/** A ride as a path in metres on a flat local map, with elapsed time along it. */
import { isLongHole } from '../core/position.ts'
import type { Sample, Track } from '../core/track.ts'
import { latE7, lonE7, type LatE7, type LonE7 } from '../core/units.ts'

export type Point = { readonly x: number; readonly y: number }
export type Place = { readonly lat: LatE7; readonly lon: LonE7 }

export type Fix = Point & {
  readonly ms: number
  readonly along: number
  readonly isRecorded: boolean
}

export type FlatMap = {
  readonly toPoint: (place: Place) => Point
  readonly toPlace: (point: Point) => Place
}

const STANDING_RADIUS_METERS = 5
const SHORTEST_STAND_MS = 5_000
const METERS_PER_E7 = 111_320 / 10_000_000

export function flatMapAround(origin: Place): FlatMap {
  const perLat = METERS_PER_E7
  const perLon = METERS_PER_E7 * Math.cos((origin.lat / 10_000_000) * (Math.PI / 180))
  return {
    toPoint: ({ lat, lon }) => ({ x: (lon - origin.lon) * perLon, y: (lat - origin.lat) * perLat }),
    toPlace: ({ x, y }) => ({
      lat: latE7(Math.round(origin.lat + y / perLat)),
      lon: lonE7(Math.round(origin.lon + x / perLon)),
    }),
  }
}

export function pathOf(track: Track, { toPoint }: FlatMap): Fix[] {
  let along = 0
  let previous: Point | undefined
  return withoutWander(recordedPoints(track, toPoint)).map((point) => {
    along += previous ? distance(previous, point) : 0
    previous = point
    return { ...point, along }
  })
}

type Recorded = Omit<Fix, 'along'>

function recordedPoints(track: Track, toPoint: FlatMap['toPoint']): Recorded[] {
  let previous: Sample = track[0]
  return track.map((sample) => {
    const here = toPoint(sample)
    const isPause = distance(toPoint(previous), here) <= STANDING_RADIUS_METERS
    const isRecorded = isPause || !isLongHole(previous, sample)
    previous = sample
    return { ...here, ms: sample.time, isRecorded }
  })
}

function withoutWander(points: readonly Recorded[]): Recorded[] {
  const groups: [Recorded, ...Recorded[]][] = []
  for (const point of points) {
    const group = groups.at(-1)
    if (group && distance(group[0], point) <= STANDING_RADIUS_METERS) group.push(point)
    else groups.push([point])
  }
  return groups.flatMap((group) => {
    const [arrival] = group
    const departure = group.at(-1) ?? arrival
    if (departure.ms - arrival.ms < SHORTEST_STAND_MS) return group
    const isRecorded = group.slice(1).every((point) => point.isRecorded)
    return [arrival, { ...arrival, ms: departure.ms, isRecorded }]
  })
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

export function lengthOf(path: readonly Fix[]): number {
  return (path.at(-1)?.along ?? 0) - (path[0]?.along ?? 0)
}

export function between(a: Fix, b: Fix, share: number): Fix {
  const mix = (from: number, to: number) => from + (to - from) * share
  return {
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    ms: mix(a.ms, b.ms),
    along: mix(a.along, b.along),
    isRecorded: b.isRecorded,
  }
}

export function closest(point: Point, [a, b]: [Fix, Fix]): Fix {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const squared = dx * dx + dy * dy
  const share = squared === 0 ? 0 : ((point.x - a.x) * dx + (point.y - a.y) * dy) / squared
  return between(a, b, Math.min(1, Math.max(0, share)))
}

export function piecesBetween(points: readonly Fix[], path: readonly Fix[]): Fix[][] {
  let next = 0
  return points.slice(1).map((end, index) => {
    const first = next
    while ((path[next]?.along ?? Infinity) < end.along) next += 1
    return [points[index] ?? end, ...path.slice(first, next), end]
  })
}

export function evenlySpaced(path: readonly Fix[], pieces: number): Fix[] {
  const [first, ...rest] = path
  if (!first) return []
  const length = lengthOf(path)
  const spaced: Fix[] = [first]
  let from = first
  for (const to of rest) {
    while (spaced.length < pieces) {
      const target = first.along + (length * spaced.length) / pieces
      if (to.along < target) break
      const span = to.along - from.along
      spaced.push(between(from, to, span === 0 ? 0 : (target - from.along) / span))
    }
    from = to
  }
  spaced.push(from)
  return spaced
}

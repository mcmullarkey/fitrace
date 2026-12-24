/** The shared course, and each ride's laps of it timed at the same points. */
import type { Track } from '../core/track.ts'
import { millis, type Millis } from '../core/units.ts'
import { findLoop } from './loop.ts'
import { knownPieces } from './known.ts'
import { matchToCourse } from './match.ts'
import { evenlySpaced, flatMapAround, lengthOf, pathOf, piecesBetween, type FlatMap, type Fix, type Place } from './path.ts'
import { gateAt, passes, pathBetween, type Gate } from './passes.ts'
import type { Splits } from './splits.ts'

export type Lap = Splits & { readonly start: Millis }

export type Course = {
  readonly kind: 'Loop' | 'OneWay'
  readonly length: number
  readonly places: readonly Place[]
  readonly points: readonly Fix[]
  readonly pieces: readonly (readonly Fix[])[]
  readonly flatMap: FlatMap
  readonly start: Gate
  readonly finish: Gate
}

const FINEST_STEP_METERS = 5
const MOST_PIECES = 2_000
const SHORTEST_COURSE_METERS = 100
const LENGTH_TOLERANCE = 0.2

export function courseOf(track: Track): Course | undefined {
  const flatMap = flatMapAround(track[0])
  const path = pathOf(track, flatMap)
  const loop = findLoop(path)
  if (loop) {
    const gate = gateAt(loop.start, loop.next)
    const [lap] = cutAt(path, gate, gate, loop.length)
    if (lap) return courseAlong(lap, 'Loop', flatMap, gate, gate)
  }
  if (lengthOf(path) < SHORTEST_COURSE_METERS) return undefined
  const points = evenlySpaced(path, piecesFor(lengthOf(path)))
  const [first, second] = points
  const [beforeLast, last] = points.slice(-2)
  if (!first || !second || !beforeLast || !last) return undefined
  const finish = { ...gateAt(beforeLast, last), at: last }
  return courseAlong(path, 'OneWay', flatMap, gateAt(first, second), finish)
}

export function lapsOf(course: Course, track: Track): Lap[] {
  const path = pathOf(track, course.flatMap)
  const { start, finish, length } = course
  const cuts = course.kind === 'Loop' ? cutAt(path, start, finish, length) : cutOnce(path, course)
  return cuts
    .filter((cut) => Math.abs(lengthOf(cut) / length - 1) <= LENGTH_TOLERANCE)
    .map((cut) => {
      const match = matchToCourse(course.points, evenlySpaced(cut, course.points.length - 1))
      const start = millis(Math.round(cut[0]?.ms ?? 0))
      return { start, ms: match.ms.map((at) => millis(Math.round(at))), isKnown: knownPieces(course.pieces, cut, match) }
    })
}

function cutAt(path: readonly Fix[], start: Gate, finish: Gate, length: number): Fix[][] {
  if (start !== finish) return []
  const found = passes(path, start, length / 2)
  return found.flatMap((from, index) => {
    const to = found[index + 1]
    return to ? [pathBetween(path, from, to)] : []
  })
}

function cutOnce(path: readonly Fix[], { start, finish, length }: Course): Fix[][] {
  const from = passes(path, start, length / 2)[0]
  const to = passes(path, finish, length / 2).at(-1)
  return from && to && to.along > from.along ? [pathBetween(path, from, to)] : []
}

function courseAlong(
  path: readonly Fix[],
  kind: Course['kind'],
  flatMap: FlatMap,
  start: Gate,
  finish: Gate,
): Course {
  const length = lengthOf(path)
  const points = evenlySpaced(path, piecesFor(length))
  return { kind, length, points, pieces: piecesBetween(points, path), places: points.map(flatMap.toPlace), flatMap, start, finish }
}

function piecesFor(length: number): number {
  return Math.min(MOST_PIECES, Math.ceil(length / FINEST_STEP_METERS))
}

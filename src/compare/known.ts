/** Which pieces of the course a lap was recorded on, and beside, all the way through. */
import type { Match } from './match.ts'
import { SAME_PLACE_METERS } from './passes.ts'
import { closest, distance, type Fix } from './path.ts'

export function knownPieces(course: readonly (readonly Fix[])[], lap: readonly Fix[], { ms, isBeside }: Match): boolean[] {
  const start = lap[0]?.ms ?? 0
  const doubtful = doubtfulTimes(course, lap, ms.map((elapsed) => start + elapsed))
  return course.map((_, piece) => {
    const from = start + (ms[piece] ?? 0)
    const to = start + (ms[piece + 1] ?? 0)
    const isReached = isBeside[piece] === true && isBeside[piece + 1] === true
    return isReached && !doubtful.some((time) => time.from < to && from < time.to)
  })
}

function doubtfulTimes(course: readonly (readonly Fix[])[], lap: readonly Fix[], passedAt: readonly number[]) {
  let piece = 0
  let previous: { fix: Fix; isBeside: boolean } | undefined
  return lap.flatMap((fix) => {
    while (piece < course.length - 1 && fix.ms > (passedAt[piece + 1] ?? Infinity)) piece += 1
    const nearby = course.slice(Math.max(0, piece - 1), piece + 2)
    const isBeside = nearby.some((line) => apartFrom(line, fix) <= SAME_PLACE_METERS)
    const before = previous
    previous = { fix, isBeside }
    if (!before || (before.isBeside && isBeside && fix.isRecorded)) return []
    return [{ from: before.fix.ms, to: fix.ms }]
  })
}

function apartFrom(line: readonly Fix[], fix: Fix): number {
  return Math.min(...line.slice(1).map((to, index) => distance(fix, closest(fix, [line[index] ?? to, to]))))
}

/** Lines a lap up with the course by place, never by clock (dynamic time warping). */
import { closest, distance, type Fix, type Point } from './path.ts'
import { SAME_PLACE_METERS } from './passes.ts'

export type Match = { readonly ms: readonly number[]; readonly isBeside: readonly boolean[] }

const enum Came {
  FromStart,
  AlongCourse,
  AlongLap,
  AlongBoth,
}

export function matchToCourse(course: readonly Fix[], lap: readonly Fix[]): Match {
  const start = lap[0]?.ms ?? 0
  const end = lap.at(-1)?.ms ?? start
  let latest = 0
  const matched = cheapestPairs(course, lap).map((candidates, index) => {
    const nearest = nearestOnLap(course[index], lap, candidates)
    const isFirst = index === 0
    const isLast = index === course.length - 1
    latest = isFirst ? 0 : isLast ? end - start : Math.max(latest, nearest.fix.ms - start)
    return { ms: latest, isBeside: nearest.apart <= SAME_PLACE_METERS }
  })
  return { ms: matched.map(({ ms }) => ms), isBeside: matched.map(({ isBeside }) => isBeside) }
}

function nearestOnLap(point: Point | undefined, lap: readonly Fix[], candidates: readonly number[]) {
  const options = candidates.flatMap((index) => {
    const here = lap[index]
    if (!point || !here) return []
    const beside = [lap[index - 1], lap[index + 1]].filter((fix) => fix !== undefined)
    const from = index === 0 ? [here] : []
    return [...from, ...beside.map((other) => closest(point, ordered(here, other)))]
  })
  return options
    .map((fix) => ({ fix, apart: point ? distance(point, fix) : Infinity }))
    .reduce((a, b) => (b.apart < a.apart ? b : a))
}

function ordered(a: Fix, b: Fix): [Fix, Fix] {
  return a.along <= b.along ? [a, b] : [b, a]
}

function cheapestPairs(course: readonly Fix[], lap: readonly Fix[]): number[][] {
  const width = lap.length
  const came = new Uint8Array(course.length * width)
  let above = new Float64Array(width).fill(Infinity)
  course.forEach((point, row) => {
    const costs = new Float64Array(width)
    let left = Infinity
    let diagonal = Infinity
    lap.forEach((fix, column) => {
      const up = above[column] ?? Infinity
      const apart = (point.x - fix.x) ** 2 + (point.y - fix.y) ** 2
      const isStart = row === 0 && column === 0
      const best = isStart ? 0 : Math.min(diagonal, up, left)
      came[row * width + column] = isStart
        ? Came.FromStart
        : best === diagonal
          ? Came.AlongBoth
          : best === up
            ? Came.AlongCourse
            : Came.AlongLap
      diagonal = up
      left = best + apart
      costs[column] = left
    })
    above = costs
  })
  return walkBack(came, course.length, width)
}

function walkBack(came: Uint8Array, height: number, width: number): number[][] {
  const pairs: number[][] = Array.from({ length: height }, () => [])
  let row = height - 1
  let column = width - 1
  while (row >= 0 && column >= 0) {
    pairs[row]?.push(column)
    const step = came[row * width + column]
    if (step === Came.FromStart) break
    if (step !== Came.AlongLap) row -= 1
    if (step !== Came.AlongCourse) column -= 1
  }
  return pairs
}

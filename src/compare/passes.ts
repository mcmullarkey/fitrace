/** When a path crosses a line on the course, going the right way. */
import { between, distance, type Fix, type Point } from './path.ts'

export type Gate = { readonly at: Point; readonly heading: Point }

export const SAME_PLACE_METERS = 25

export function gateAt(at: Point, next: Point): Gate {
  const length = distance(at, next)
  return { at, heading: { x: (next.x - at.x) / length, y: (next.y - at.y) / length } }
}

export function passes(path: readonly Fix[], gate: Gate, apartMeters: number): Fix[] {
  const groups: Fix[][] = []
  for (const crossing of crossings(path, gate)) {
    const group = groups.at(-1)
    const last = group?.at(-1)
    if (group && last && crossing.along - last.along < apartMeters) group.push(crossing)
    else groups.push([crossing])
  }
  return groups.flatMap((group) => group.slice(0, 1))
}

function crossings(path: readonly Fix[], gate: Gate): Fix[] {
  const beyond = (point: Point) =>
    (point.x - gate.at.x) * gate.heading.x + (point.y - gate.at.y) * gate.heading.y
  const isNear = (point: Point) => distance(point, gate.at) <= SAME_PLACE_METERS
  const found: Fix[] = []
  const first = path[0]
  if (first && beyond(first) > 0 && isNear(first)) found.push(first)
  path.forEach((to, index) => {
    const from = path[index - 1]
    if (!from || beyond(from) > 0 || beyond(to) <= 0) return
    const crossing = between(from, to, -beyond(from) / (beyond(to) - beyond(from)))
    if (isNear(crossing)) found.push(crossing)
  })
  const last = path.at(-1)
  if (last && beyond(last) <= 0 && isNear(last)) found.push(last)
  return found
}

export function pathBetween(path: readonly Fix[], start: Fix, end: Fix): Fix[] {
  return [start, ...path.filter(({ along }) => along > start.along && along < end.along), end]
}

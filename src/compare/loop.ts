/** Finds the loop a ride repeats: where it begins, and how long one lap is. */
import { distance, evenlySpaced, lengthOf, type Fix } from './path.ts'
import { SAME_PLACE_METERS } from './passes.ts'

export type Loop = { readonly start: Fix; readonly next: Fix; readonly length: number }

const SHORTEST_LAP_METERS = 200
const FINEST_STEP_METERS = 10
const MOST_PIECES = 3_000
const REPEATED_SHARE_OF_LAP = 0.9
const SMALLEST_LOOP_ACROSS_METERS = 60

type Repeat = { readonly from: number; readonly shift: number; readonly meanApart: number }

export function findLoop(path: readonly Fix[]): Loop | undefined {
  const length = lengthOf(path)
  const pieces = Math.min(MOST_PIECES, Math.floor(length / FINEST_STEP_METERS))
  if (pieces < 2) return undefined
  const step = length / pieces
  const points = evenlySpaced(path, pieces)
  const repeat = shortestRepeat(points, Math.ceil(SHORTEST_LAP_METERS / step))
  if (!repeat) return undefined
  const stepsPastTheEntry = repeat.from === 0 ? 0 : Math.ceil((2 * SAME_PLACE_METERS) / step)
  const start = points[repeat.from + stepsPastTheEntry]
  const next = points[repeat.from + stepsPastTheEntry + 2]
  return start && next && { start, next, length: repeat.shift * step }
}

function shortestRepeat(points: readonly Fix[], shortest: number): Repeat | undefined {
  let best: Repeat | undefined
  for (let shift = shortest; shift * (1 + REPEATED_SHARE_OF_LAP) < points.length; shift += 1) {
    const repeat = repeatAt(points, shift)
    if (repeat && (!best || repeat.meanApart < best.meanApart)) best = repeat
    else if (best) return best
  }
  return best
}

function repeatAt(points: readonly Fix[], shift: number): Repeat | undefined {
  const needed = Math.ceil(shift * REPEATED_SHARE_OF_LAP)
  let run = 0
  let sum = 0
  for (let index = 0; index + shift < points.length; index += 1) {
    const now = points[index]
    const lapLater = points[index + shift]
    const apart = now && lapLater ? distance(now, lapLater) : Infinity
    if (apart > SAME_PLACE_METERS) {
      run = 0
      sum = 0
      continue
    }
    run += 1
    sum += apart
    const from = index - run + 1
    if (run >= needed && isWide(points.slice(from, from + shift))) {
      return { from, shift, meanApart: sum / run }
    }
  }
  return undefined
}

function isWide(lap: readonly Fix[]): boolean {
  const [first] = lap
  return first !== undefined && lap.some((point) => distance(first, point) > SMALLEST_LOOP_ACROSS_METERS)
}

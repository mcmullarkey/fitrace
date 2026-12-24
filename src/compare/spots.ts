/** The stretches that cost the most time, wherever they begin, each cut down to where it was lost. */
import { sectionBetween, type Section, type Splits } from './splits.ts'

const WORTH_SHOWING_MS = 1_000
const SHARE_KEPT = 0.95

export function costliestSpots(mine: Splits, theirs: Splits, width: number, most: number): Section[] {
  const windows = Array.from({ length: Math.max(0, mine.ms.length - width) }, (_, from) => from)
    .map((from) => sectionBetween(mine, theirs, from, from + width))
    .filter(isWorthShowing)
    .sort(costliestFirst)
  const chosen: Section[] = []
  for (const candidate of windows) {
    if (chosen.length === most) break
    const overlaps = chosen.some(({ from, to }) => candidate.from < to && from < candidate.to)
    if (!overlaps) chosen.push(candidate)
  }
  return chosen.map((spot) => narrowed(mine, theirs, spot)).sort(costliestFirst)
}

function narrowed(mine: Splits, theirs: Splits, spot: Section): Section {
  const isEnough = (section: Section) => isWorthShowing(section) && section.lost >= spot.lost * SHARE_KEPT
  const pointsFrom = (first: number) => Array.from({ length: spot.to - first }, (_, step) => first + step)
  const late = pointsFrom(spot.from).map((from) => sectionBetween(mine, theirs, from, spot.to)).findLast(isEnough) ?? spot
  return pointsFrom(late.from).map((before) => sectionBetween(mine, theirs, late.from, before + 1)).find(isEnough) ?? late
}

function isWorthShowing({ lost, isKnown }: Section): boolean {
  return isKnown && lost >= WORTH_SHOWING_MS
}

function costliestFirst(a: Section, b: Section): number {
  return b.lost - a.lost
}

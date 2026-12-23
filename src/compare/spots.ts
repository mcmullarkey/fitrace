/** The stretches that cost the most time, wherever they begin. */
import { lostBetween, type Section, type Splits } from './splits.ts'

const WORTH_SHOWING_MS = 1_000

export function costliestSpots(mine: Splits, theirs: Splits, width: number, most: number): Section[] {
  const starts = Array.from({ length: Math.max(0, mine.ms.length - width) }, (_, from) => from)
  const windows = starts
    .map((from) => ({
      from,
      to: from + width,
      lost: lostBetween(mine, theirs, from, from + width),
      isKnown: [mine, theirs].every(({ isKnown }) => isKnown.slice(from, from + width + 1).every(Boolean)),
    }))
    .filter(({ lost, isKnown }) => isKnown && lost >= WORTH_SHOWING_MS)
    .sort((a, b) => b.lost - a.lost)
  const spots: Section[] = []
  for (const candidate of windows) {
    if (spots.length === most) break
    const overlaps = spots.some(({ from, to }) => candidate.from < to && from < candidate.to)
    if (!overlaps) spots.push(candidate)
  }
  return spots
}

/** Splits a stretch into equal parts, to show which of them lost the most time per meter. */
import { sectionsWithin, type Section, type Splits } from './splits.ts'

export type Part = Section & {
  readonly share: number
  readonly intensity: number
  readonly isHot: boolean
}

const MOST_PARTS = 8
const HOT_INTENSITY = 1.5
const HOT_EXCESS_MS = 500

export function partsOf(mine: Splits, theirs: Splits, whole: Section, smallest: number): Part[] {
  if (!whole.isKnown) return []
  const count = Math.max(1, Math.min(MOST_PARTS, Math.floor((whole.to - whole.from) / smallest)))
  const sections = sectionsWithin(mine, theirs, whole, count)
  const amounts = sections.map(({ lost }) => Math.max(0, whole.lost < 0 ? 0 - lost : lost))
  const total = amounts.reduce((sum, amount) => sum + amount, 0)
  const shares = percentages(amounts, total)
  return sections.map((section, index) => {
    const amount = amounts[index] ?? 0
    const evenAmount = (total * (section.to - section.from)) / (whole.to - whole.from)
    const intensity = evenAmount === 0 ? 0 : amount / evenAmount
    const isHot = intensity >= HOT_INTENSITY && amount - evenAmount >= HOT_EXCESS_MS
    return { ...section, share: shares[index] ?? 0, intensity, isHot }
  })
}

function percentages(amounts: readonly number[], total: number): number[] {
  if (total === 0) return amounts.map(() => 0)
  const floors = amounts.map((amount) => Math.floor((amount * 100) / total))
  const missing = 100 - floors.reduce((sum, floor) => sum + floor, 0)
  const byRemainder = amounts
    .map((amount, index) => ({ index, remainder: (amount * 100) % total }))
    .sort((a, b) => b.remainder - a.remainder)
  const roundedUp = new Set(byRemainder.slice(0, missing).map(({ index }) => index))
  return floors.map((floor, index) => floor + (roundedUp.has(index) ? 1 : 0))
}

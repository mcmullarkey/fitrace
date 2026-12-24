/** Elapsed time at each course point, whether each piece between them is known, and exact time lost. */
import { millis, type Millis } from '../core/units.ts'

export type Splits = { readonly ms: readonly Millis[]; readonly isKnown: readonly boolean[] }

export type Section = {
  readonly from: number
  readonly to: number
  readonly lost: Millis
  readonly isKnown: boolean
}

export function averageOf(laps: readonly [Splits, ...Splits[]]): Splits {
  return {
    ms: laps[0].ms.map((_, index) => {
      const sum = laps.reduce((total, { ms }) => total + at(ms, index), 0)
      return millis(Math.round(sum / laps.length))
    }),
    isKnown: laps[0].isKnown.map((_, index) => laps.every(({ isKnown }) => at(isKnown, index))),
  }
}

export function totalLost(mine: Splits, theirs: Splits): Millis {
  return lostBetween(mine, theirs, 0, mine.ms.length - 1)
}

export function lostBetween(mine: Splits, theirs: Splits, from: number, to: number): Millis {
  const spent = ({ ms }: Splits) => at(ms, to) - at(ms, from)
  return millis(spent(mine) - spent(theirs))
}

export function sectionsOf(mine: Splits, theirs: Splits, count: number): Section[] {
  return sectionsWithin(mine, theirs, { from: 0, to: mine.ms.length - 1 }, count)
}

type Range = { readonly from: number; readonly to: number }

export function sectionsWithin(mine: Splits, theirs: Splits, { from, to }: Range, count: number): Section[] {
  const boundary = (index: number) => from + Math.round(((to - from) * index) / count)
  return Array.from({ length: count }, (_, index) => {
    return sectionBetween(mine, theirs, boundary(index), boundary(index + 1))
  })
}

export function sectionBetween(mine: Splits, theirs: Splits, from: number, to: number): Section {
  const isKnown = [mine, theirs].every((splits) => splits.isKnown.slice(from, to).every(Boolean))
  return { from, to, lost: lostBetween(mine, theirs, from, to), isKnown }
}

export function lostInUnknown(mine: Splits, theirs: Splits): Millis {
  const unknown = sectionsOf(mine, theirs, mine.isKnown.length).filter(({ isKnown }) => !isKnown)
  return millis(unknown.reduce((total, { lost }) => total + lost, 0))
}

function at<T>(values: readonly T[], index: number): T {
  const value = values[index]
  if (value === undefined) throw new RangeError(`no course point ${String(index)}`)
  return value
}

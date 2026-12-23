/** Elapsed time at each course point, and exact time lost between two sets of them. */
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
  const last = mine.ms.length - 1
  const boundary = (index: number) => Math.round((last * index) / count)
  return Array.from({ length: count }, (_, index) => {
    const from = boundary(index)
    const to = boundary(index + 1)
    const known = ({ isKnown }: Splits) => isKnown.slice(from, to + 1).every(Boolean)
    return { from, to, lost: lostBetween(mine, theirs, from, to), isKnown: known(mine) && known(theirs) }
  })
}

function at<T>(values: readonly T[], index: number): T {
  const value = values[index]
  if (value === undefined) throw new RangeError(`no course point ${String(index)}`)
  return value
}

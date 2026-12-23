/** Which laps can be compared, and what the chosen pair shows. */
import { courseOf, lapsOf, type Course } from '../compare/course.ts'
import { liveGaps, progressOf, type LiveGap, type Progress } from '../compare/live-gap.ts'
import { averageOf, lostBetween, sectionsOf, totalLost, type Section, type Splits } from '../compare/splits.ts'
import { costliestSpots } from '../compare/spots.ts'
import type { Ride } from '../core/ride.ts'
import type { Millis } from '../core/units.ts'
import type { ComparisonScene, CourseRange, CourseStretch, Pair } from '../view/scene.ts'

type NamedRide = Ride & { readonly name: string }

type Effort = {
  readonly id: string
  readonly label: string
  readonly name: string
  readonly isAverage: boolean
  readonly splits: Splits
}

export type Analysis = {
  readonly course: Course
  readonly efforts: readonly Effort[]
  readonly progress: readonly (Progress | undefined)[]
  readonly unmatched: readonly string[]
  readonly suggestedPair: Pair | undefined
}

const SPOT_METERS = 100
const MOST_SPOTS = 5
const COLORED_STRETCHES = 40

export function analyze(riders: readonly NamedRide[]): Analysis | undefined {
  const [first] = riders
  const course = first && courseOf(first.track)
  if (!course) return undefined
  const byRider = riders.map(({ name, track }, index) => {
    const laps = lapsOf(course, track)
    return { name, laps: effortsOf(name, index, laps), progress: progressOf(laps) }
  })
  return {
    course,
    efforts: byRider.flatMap(({ laps }) => laps),
    progress: byRider.map(({ progress }) => progress),
    unmatched: byRider.filter(({ laps }) => laps.length === 0).map(({ name }) => name),
    suggestedPair: suggestPair(byRider.map(({ laps }) => laps).filter(({ length }) => length > 0)),
  }
}

export function comparisonScene(
  { course, efforts, unmatched }: Analysis,
  pair: Pair | undefined,
): ComparisonScene {
  const mine = efforts.find(({ id }) => id === pair?.mine)
  const theirs = efforts.find(({ id }) => id === pair?.theirs)
  const choices = efforts.map(({ id, label }) => ({ id, label }))
  if (!pair || !mine || !theirs) return { unmatched, choices, result: undefined }

  const pieces = course.points.length - 1
  const stretch = (section: Section) => stretchOf(course, section)
  const width = Math.min(pieces, Math.round((SPOT_METERS / course.length) * pieces))
  return {
    unmatched,
    choices,
    result: {
      pair,
      mine: mine.name,
      theirs: theirs.name,
      isLoop: course.kind === 'Loop',
      isPerLap: course.kind === 'Loop' && mine.isAverage && theirs.isAverage,
      lost: totalLost(mine.splits, theirs.splits),
      meters: Math.round(course.length),
      gap: mine.splits.ms.map((_, to) => lostBetween(mine.splits, theirs.splits, 0, to)),
      stretches: sectionsOf(mine.splits, theirs.splits, Math.min(pieces, COLORED_STRETCHES)).map(stretch),
      spots: costliestSpots(mine.splits, theirs.splits, Math.max(1, width), MOST_SPOTS).map(stretch),
    },
  }
}

export function measure({ course, efforts }: Analysis, pair: Pair, { from, to }: CourseRange): CourseStretch | undefined {
  const mine = efforts.find(({ id }) => id === pair.mine)?.splits
  const theirs = efforts.find(({ id }) => id === pair.theirs)?.splits
  if (!mine || !theirs) return undefined
  const isKnown = [mine, theirs].every((splits) => splits.isKnown.slice(from, to + 1).every(Boolean))
  return stretchOf(course, { from, to, lost: lostBetween(mine, theirs, from, to), isKnown })
}

export function gapsAt({ progress }: Analysis, riders: readonly Ride[], time: Millis): (LiveGap | undefined)[] {
  return liveGaps(
    riders.map(({ offset }, index) => ({ progress: progress[index], offsetMs: offset * 1_000 })),
    time,
  )
}

function stretchOf(course: Course, section: Section): CourseStretch {
  return {
    ...section,
    fromMeters: metersAt(course, section.from),
    toMeters: metersAt(course, section.to),
    path: course.places.slice(section.from, section.to + 1),
  }
}

function effortsOf(name: string, riderIndex: number, laps: readonly Splits[]): Effort[] {
  const [first, ...rest] = laps
  if (!first) return []
  const id = String(riderIndex)
  if (rest.length === 0) return [{ id, label: name, name, isAverage: true, splits: first }]
  const average = { id, label: `${name} · avg lap`, name, isAverage: true, splits: averageOf([first, ...rest]) }
  const single = laps.map((splits, index) => {
    const label = `${name} · lap ${String(index + 1)}`
    return { id: `${id}/${String(index + 1)}`, label, name: label, isAverage: false, splits }
  })
  return [average, ...single]
}

function suggestPair([mine, theirs]: readonly (readonly Effort[])[]): Pair | undefined {
  if (mine?.[0] && theirs?.[0]) return { mine: mine[0].id, theirs: theirs[0].id }
  const laps = [...(mine ?? [])].filter(({ isAverage }) => !isAverage).sort((a, b) => duration(a) - duration(b))
  const [fastest] = laps
  const slowest = laps.at(-1)
  return fastest && slowest && fastest !== slowest ? { mine: slowest.id, theirs: fastest.id } : undefined
}

function duration({ splits }: Effort): number {
  return splits.ms.at(-1) ?? 0
}

function metersAt({ points, length }: Course, index: number): number {
  return Math.round((index / (points.length - 1)) * length)
}

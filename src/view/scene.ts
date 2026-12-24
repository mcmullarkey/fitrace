/** Everything the screen shows, as plain data. The view keeps no other state. */
import type { Position } from '../core/position.ts'
import type { Suggestion } from '../core/ride.ts'
import type { Timeline } from '../core/timeline.ts'
import type { Track } from '../core/track.ts'
import type { LatE7, LonE7, Millis, Seconds } from '../core/units.ts'

export type LiveGap = { readonly kind: 'Leader' } | { readonly kind: 'Behind'; readonly by: Millis }

export type NamedSuggestion = Suggestion & { readonly reference: string }

export type SceneRider = {
  readonly name: string
  readonly track: Track
  readonly position: Position
  readonly lines: readonly (readonly Place[])[]
  readonly offset: Seconds
  readonly suggestion: NamedSuggestion | undefined
  readonly gap: LiveGap | undefined
}

export type FileProblem = { readonly file: string; readonly message: string; readonly isSerious: boolean }

export type ViewName = 'Replay' | 'Losses' | 'Stretch' | 'Laps'

export type Place = { readonly lat: LatE7; readonly lon: LonE7 }

export type Pair = { readonly mine: string; readonly theirs: string }

export type CourseRange = { readonly from: number; readonly to: number }

export type CourseStretch = CourseRange & {
  readonly fromMeters: number
  readonly toMeters: number
  readonly lost: Millis
  readonly isKnown: boolean
  readonly msPer100m: Millis
  readonly path: readonly Place[]
}

export type StretchPart = CourseStretch & {
  readonly share: number
  readonly intensity: number
  readonly isHot: boolean
}

export type HotSpot = CourseStretch & { readonly parts: readonly StretchPart[] }

export type ComparisonResult = {
  readonly pair: Pair
  readonly mine: string
  readonly theirs: string
  readonly isPerLap: boolean
  readonly lost: Millis
  readonly lostInUnknown: Millis
  readonly meters: number
  readonly gap: readonly Millis[]
  readonly stretches: readonly CourseStretch[]
  readonly spots: readonly HotSpot[]
  readonly course: readonly Place[]
  readonly isLoop: boolean
}

export type ComparisonScene = {
  readonly unmatched: readonly string[]
  readonly choices: readonly { readonly id: string; readonly label: string }[]
  readonly result: ComparisonResult | undefined
}

export type Playhead = { readonly timeline: Timeline; readonly time: Millis }

export type Scene = {
  readonly riders: readonly SceneRider[]
  readonly playhead: Playhead | undefined
  readonly comparison: ComparisonScene | undefined
  readonly selection: HotSpot | undefined
  readonly showTiles: boolean
  readonly drawsAsRidden: boolean
  readonly view: ViewName
  readonly showAllSpots: boolean
  readonly problems: readonly FileProblem[]
}

const COLORS = ['#15191e', '#7a35d6', '#0a7d57', '#c01f6d', '#7a5c00', '#00707e', '#8a2b2b', '#4b5563']

export function colorOf(riderIndex: number): string {
  return COLORS[riderIndex % COLORS.length] ?? 'black'
}

export function initialOf(name: string): string {
  return (/[\p{L}\p{N}]/u.exec(name)?.[0] ?? '?').toUpperCase()
}

const FIRST_SPOTS = 3

export function shownSpots({ comparison, showAllSpots }: Scene): readonly HotSpot[] {
  const spots = comparison?.result?.spots ?? []
  return showAllSpots ? spots : spots.slice(0, FIRST_SPOTS)
}

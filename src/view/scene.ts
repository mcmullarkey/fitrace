/** Everything the screen shows, as plain data. The view keeps no other state. */
import type { Position } from '../core/position.ts'
import type { Suggestion } from '../core/ride.ts'
import type { Timeline } from '../core/timeline.ts'
import type { Track } from '../core/track.ts'
import type { LatE7, LonE7, Millis, Seconds } from '../core/units.ts'

export type NamedSuggestion = Suggestion & { readonly reference: string }

export type SceneRider = {
  readonly name: string
  readonly track: Track
  readonly position: Position
  readonly offset: Seconds
  readonly suggestion: NamedSuggestion | undefined
}

export type FileProblem = { readonly file: string; readonly message: string }

export type Pair = { readonly mine: string; readonly theirs: string }

export type CourseStretch = {
  readonly fromMeters: number
  readonly toMeters: number
  readonly lost: Millis
  readonly isKnown: boolean
  readonly path: readonly { readonly lat: LatE7; readonly lon: LonE7 }[]
}

export type ComparisonScene = {
  readonly unmatched: readonly string[]
  readonly choices: readonly { readonly id: string; readonly label: string }[]
  readonly result:
    | {
        readonly pair: Pair
        readonly mine: string
        readonly theirs: string
        readonly isPerLap: boolean
        readonly lost: Millis
        readonly stretches: readonly CourseStretch[]
        readonly spots: readonly CourseStretch[]
      }
    | undefined
}

export type Playhead = { readonly timeline: Timeline; readonly time: Millis }

export type Scene = {
  readonly riders: readonly SceneRider[]
  readonly playhead: Playhead | undefined
  readonly comparison: ComparisonScene | undefined
  readonly showTiles: boolean
  readonly problems: readonly FileProblem[]
}

const COLORS = ['#d1345b', '#0b6e99', '#b35c00', '#6a4c93', '#2e7d32', '#8c2f39', '#00798c', '#5f5f00']

export function colorOf(riderIndex: number): string {
  return COLORS[riderIndex % COLORS.length] ?? 'black'
}

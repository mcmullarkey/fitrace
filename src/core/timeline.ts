/** The span of time the slider covers. */
import type { Track } from './track.ts'
import { millis, type Millis } from './units.ts'

export type Timeline = { readonly start: Millis; readonly end: Millis }

export const SLIDER_STEP_MS = 1_000

export function timelineOf(tracks: readonly [Track, ...Track[]]): Timeline {
  const starts = tracks.map(([first]) => first.time)
  const ends = tracks.map((track) => (track.at(-1) ?? track[0]).time)
  return {
    start: millis(Math.floor(Math.min(...starts) / SLIDER_STEP_MS) * SLIDER_STEP_MS),
    end: millis(Math.ceil(Math.max(...ends) / SLIDER_STEP_MS) * SLIDER_STEP_MS),
  }
}

export function nearestIn({ start, end }: Timeline, time: Millis): Millis {
  if (time < start) return start
  return time > end ? end : time
}

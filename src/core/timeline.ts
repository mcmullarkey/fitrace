/** The span of time the slider covers. */
import { shownSpan, type Ride } from './ride.ts'
import { millis, type Millis } from './units.ts'

export type Timeline = { readonly start: Millis; readonly end: Millis }

export const SLIDER_STEP_MS = 1_000

export function timelineOf(rides: readonly [Ride, ...Ride[]]): Timeline {
  const spans = rides.map(shownSpan)
  const starts = spans.map(({ start }) => start)
  const ends = spans.map(({ end }) => end)
  return {
    start: millis(Math.floor(Math.min(...starts) / SLIDER_STEP_MS) * SLIDER_STEP_MS),
    end: millis(Math.ceil(Math.max(...ends) / SLIDER_STEP_MS) * SLIDER_STEP_MS),
  }
}

export function nearestIn({ start, end }: Timeline, time: Millis): Millis {
  if (time < start) return start
  return time > end ? end : time
}

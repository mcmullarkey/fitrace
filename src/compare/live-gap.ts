/** How far behind the leader each rider is, in time, at one moment of the race. */
import { millis, type Millis } from '../core/units.ts'
import type { Lap } from './course.ts'

export type Progress = { readonly passedAt: readonly number[]; readonly isKnown: readonly boolean[] }

export type LiveGap = { readonly kind: 'Leader' } | { readonly kind: 'Behind'; readonly by: Millis }

type Reached = { readonly rider: Racer; readonly point: number; readonly at: number }
export type Racer = { readonly progress: Progress | undefined; readonly offsetMs: number }

const SAME_INSTANT_MS = 2

export function progressOf(laps: readonly Lap[]): Progress | undefined {
  const passedAt: number[] = []
  const isKnown: boolean[] = []
  for (const lap of laps) {
    const previousEnd = passedAt.at(-1)
    const followsOn = previousEnd === undefined || Math.abs(lap.start - previousEnd) <= SAME_INSTANT_MS
    if (!followsOn) break
    const skipSharedPoint = previousEnd === undefined ? 0 : 1
    passedAt.push(...lap.ms.slice(skipSharedPoint).map((ms) => lap.start + ms))
    isKnown.push(...lap.isKnown.slice(skipSharedPoint))
  }
  return passedAt.length > 0 ? { passedAt, isKnown } : undefined
}

export function liveGaps(racers: readonly Racer[], time: Millis): (LiveGap | undefined)[] {
  const reached = racers.map((racer) => reachedBy(racer, time))
  const racing = reached.filter((place) => place !== undefined)
  if (racing.length < 2) return racers.map(() => undefined)
  const leader = racing.reduce((a, b) => (isAhead(b, a) ? b : a))
  return reached.map((place) => {
    if (!place) return undefined
    if (place === leader) return { kind: 'Leader' }
    if (place.rider.progress?.isKnown[Math.floor(place.point)] === false) return undefined
    const leaderPassed = passedAt(leader.rider, place.point)
    return leaderPassed === undefined
      ? undefined
      : { kind: 'Behind', by: millis(Math.max(0, Math.round(place.at - leaderPassed))) }
  })
}

function isAhead(a: Reached, b: Reached): boolean {
  return a.point === b.point ? a.at < b.at : a.point > b.point
}

function reachedBy(rider: Racer, time: Millis): Reached | undefined {
  const times = rider.progress?.passedAt ?? []
  const first = times[0]
  const last = times.at(-1)
  const own = time - rider.offsetMs
  if (first === undefined || last === undefined || own < first) return undefined
  if (own >= last) return { rider, point: times.length - 1, at: last + rider.offsetMs }
  const next = times.findIndex((passed) => passed > own)
  const before = times[next - 1] ?? first
  const after = times[next] ?? last
  return { rider, point: next - 1 + (own - before) / (after - before), at: time }
}

function passedAt({ progress, offsetMs }: Racer, point: number): number | undefined {
  const before = progress?.passedAt[Math.floor(point)]
  const after = progress?.passedAt[Math.ceil(point)]
  if (before === undefined || after === undefined) return undefined
  return before + (after - before) * (point % 1) + offsetMs
}

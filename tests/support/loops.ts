/** Generates laps of a kidney-shaped loop where the time lost, and where, is known exactly. */
import { formatUtc } from '../../src/core/time.ts'
import { isTrack, type Track } from '../../src/core/track.ts'
import { latE7, lonE7, millis } from '../../src/core/units.ts'

export const LOOP_METERS = 1_200
const E7_PER_METER_NORTH = 10_000_000 / 111_320
const LAT = 51.507
const LON = -0.17

export type LoopRide = {
  readonly laps: number
  readonly startMs?: number
  readonly startMeters?: number
  readonly metersPastFinish?: number
  readonly backwardsMeters?: number
  readonly standingSeconds?: number
  readonly noiseMeters?: number
  readonly slow?: { readonly from: number; readonly to: number; readonly extraSeconds: number }
  readonly incident?: Incident
}

export type Incident = {
  readonly at: number
  readonly seconds: number
  readonly isRecorded: boolean
  readonly metersOff?: number
  readonly metersOn?: number
}

const SPEED = 8
const outline = traceOutline()

export function loopRide(options: LoopRide): Track {
  const { laps, startMs = 0, startMeters = 0, metersPastFinish = 60 } = options
  const { backwardsMeters = 0, standingSeconds = 0, noiseMeters = 0, slow, incident } = options
  const noise = seededNoise(noiseMeters)
  const finish = laps * LOOP_METERS + metersPastFinish
  const samples = []
  let time = startMs
  for (let i = 0; i < standingSeconds; i += 1, time += 1_000) samples.push(sampleAt(startMeters, time, noise(), noise()))
  for (let along = startMeters; along <= finish; time += 1_000) {
    samples.push(sampleAt(along, time, noise(), noise()))
    if (incident && reaches(incident.at, along, ride(along, 1, slow))) {
      const { seconds, isRecorded, metersOff = 0, metersOn = 0 } = incident
      for (let second = isRecorded ? 1 : seconds; second <= seconds; second += 1) {
        const off = metersOff * (1 - Math.abs((2 * second) / seconds - 1))
        const place = second === seconds ? along + metersOn : along
        samples.push(sampleAt(place, time + second * 1_000, noise(), noise(), off))
      }
      time += seconds * 1_000
      along += metersOn
    }
    along = ride(along, 1, slow)
  }
  for (let back = 0; back <= backwardsMeters; back += SPEED, time += 1_000) {
    samples.push(sampleAt(finish - back, time, noise(), noise()))
  }
  if (!isTrack(samples)) throw new Error('generated ride is not a valid track')
  return samples
}

export function toCsv(track: Track): string {
  const rows = track.map(({ time, lat, lon }) => {
    const timestamp = formatUtc(time).replace(' UTC', 'Z').replace(' ', 'T')
    return [timestamp, (lat / 1e7).toFixed(7), (lon / 1e7).toFixed(7)].join(',')
  })
  return ['timestamp,lat,lon', ...rows, ''].join('\n')
}

function reaches(at: number, from: number, to: number): boolean {
  return Math.floor((to - at) / LOOP_METERS) > Math.floor((from - at) / LOOP_METERS)
}

function ride(from: number, seconds: number, slow: LoopRide['slow']): number {
  const TICKS = 100
  let along = from
  for (let i = 0; i < seconds * TICKS; i += 1) {
    const place = ((along % LOOP_METERS) + LOOP_METERS) % LOOP_METERS
    const isSlow = slow && place >= slow.from && place < slow.to
    const length = isSlow ? slow.to - slow.from : 0
    along += (isSlow ? length / (length / SPEED + slow.extraSeconds) : SPEED) / TICKS
  }
  return along
}

function sampleAt(along: number, time: number, dx = 0, dy = 0, outward = 0) {
  const place = ((along % LOOP_METERS) + LOOP_METERS) % LOOP_METERS
  const { x, y } = outline[Math.round(place * 10) % outline.length] ?? { x: 0, y: 0 }
  const further = 1 + outward / Math.max(1, Math.hypot(x, y))
  const perMeterEast = E7_PER_METER_NORTH / Math.cos((LAT * Math.PI) / 180)
  return {
    time: millis(time),
    lat: latE7(Math.round(LAT * 1e7 + (y * further + dy) * E7_PER_METER_NORTH)),
    lon: lonE7(Math.round(LON * 1e7 + (x * further + dx) * perMeterEast)),
  }
}

function traceOutline(): { x: number; y: number }[] {
  const FINE = 200_000
  const raw = Array.from({ length: FINE + 1 }, (_, i) => {
    const angle = (2 * Math.PI * i) / FINE
    const radius = 1 + 0.45 * Math.cos(2 * angle) + 0.15 * Math.sin(3 * angle)
    return { x: radius * Math.cos(angle), y: 0.7 * radius * Math.sin(angle) }
  })
  let length = 0
  const lengths = raw.map((point, i) => {
    const previous = raw[i - 1] ?? point
    length += Math.hypot(point.x - previous.x, point.y - previous.y)
    return length
  })
  const scale = LOOP_METERS / length
  const points: { x: number; y: number }[] = []
  lengths.forEach((along, i) => {
    const point = raw[i]
    if (point && points.length < LOOP_METERS * 10 && along * scale * 10 >= points.length) {
      points.push({ x: point.x * scale, y: point.y * scale })
    }
  })
  return points
}

function seededNoise(meters: number): () => number {
  let state = 12_345
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648
    return (state / 2_147_483_648 - 0.5) * 2 * meters
  }
}

/** Turns a FIT file into a track. Every position record becomes a sample or a skipped row. */
import type { ReadResult, SkippedRow } from '../../core/read-result.ts'
import { crosses180, isTrack, type Sample } from '../../core/track.ts'
import { latFromSemicircles, lonFromSemicircles, millis } from '../../core/units.ts'
import { decodeFit, isFit, type Damage, type RawRecord } from './decode.ts'

const FIT_EPOCH_SECONDS = 631_065_600
const DAY_MS = 86_400_000
const FIRST_CALENDAR_TIME = 0x10000000

const WARNINGS: Record<Damage, string> = {
  CutShort: 'the file ends early, so the end of the ride may be missing',
  WrongChecksum: 'the file is damaged (its checksum is wrong), so positions may be wrong or missing',
  Unreadable: 'part of the file cannot be read, so some of the ride may be missing',
}

export function readFit(bytes: Uint8Array): ReadResult {
  const report = { rowName: 'record', skipped: [], warning: undefined } as const
  if (!isFit(bytes)) return { ...report, kind: 'refused', reason: 'this is not a FIT file' }
  const { records, damage } = decodeFit(bytes)
  const samples: Sample[] = []
  const skipped: SkippedRow[] = []
  records.forEach((record, index) => {
    const parsed = parseRecord(record, samples.at(-1), damage !== undefined)
    if (typeof parsed === 'string') skipped.push({ row: index + 1, reason: parsed })
    else samples.push(parsed)
  })
  const outcome = { ...report, skipped, warning: damage && WARNINGS[damage] }
  if (isTrack(samples)) return { ...outcome, kind: 'loaded', track: samples }
  const reason = crosses180(samples) ? 'the ride crosses 180° longitude' : 'it has no GPS positions'
  return { ...outcome, kind: 'refused', reason }
}

function parseRecord({ time, lat, lon }: RawRecord, previous: Sample | undefined, isDamaged: boolean): Sample | string {
  if (time === undefined || time < FIRST_CALENDAR_TIME) return 'no date and time'
  if (lat === undefined || lon === undefined) return 'no GPS position'
  const latitude = latFromSemicircles(lat)
  if (latitude === undefined) return 'latitude is out of range'
  const sample = { time: millis((time + FIT_EPOCH_SECONDS) * 1000), lat: latitude, lon: lonFromSemicircles(lon) }
  if (previous && sample.time <= previous.time) return 'time is not after the previous position'
  if (previous && isDamaged && sample.time - previous.time > DAY_MS) return 'time jumps by more than a day in a damaged file'
  return sample
}

/** Turns CSV text into a track. Every non-blank data row becomes a sample or a problem. */
import { parseUtc } from '../core/time.ts'
import { crosses180, isTrack, type Sample, type Track } from '../core/track.ts'
import { parseLat, parseLon } from '../core/units.ts'

export type RowProblem = { readonly line: number; readonly reason: string }

export type ReadResult =
  | { readonly kind: 'loaded'; readonly track: Track; readonly skipped: readonly RowProblem[] }
  | { readonly kind: 'refused'; readonly reason: string; readonly skipped: readonly RowProblem[] }

export function readCsv(text: string): ReadResult {
  const [header = '', ...rows] = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  const columns = header.split(',')
  const missing = ['timestamp', 'lat', 'lon'].filter((name) => !columns.includes(name))
  if (missing.length > 0) {
    return { kind: 'refused', reason: `missing column: ${missing.join(', ')}`, skipped: [] }
  }

  const samples: Sample[] = []
  const skipped: RowProblem[] = []
  rows.forEach((row, index) => {
    if (row.trim() === '') return
    const parsed = parseRow(row, columns, samples.at(-1))
    if (typeof parsed === 'string') skipped.push({ line: index + 2, reason: parsed })
    else samples.push(parsed)
  })

  if (isTrack(samples)) return { kind: 'loaded', track: samples, skipped }
  const reason = crosses180(samples) ? 'the ride crosses 180° longitude' : 'no valid rows'
  return { kind: 'refused', reason, skipped }
}

function parseRow(
  row: string,
  columns: readonly string[],
  previous: Sample | undefined,
): Sample | string {
  if (row.includes('"')) return 'quoted fields are not supported'
  const fields = row.split(',')
  if (fields.length !== columns.length) {
    return `expected ${String(columns.length)} fields, found ${String(fields.length)}`
  }
  const field = (name: string) => fields[columns.indexOf(name)] ?? ''
  const time = parseUtc(field('timestamp'))
  if (time === undefined) return 'timestamp is missing or invalid'
  const lat = parseLat(field('lat'))
  if (lat === undefined) return 'lat is missing or invalid'
  const lon = parseLon(field('lon'))
  if (lon === undefined) return 'lon is missing or invalid'
  if (previous !== undefined && time <= previous.time) return 'time is not after the previous row'
  return { time, lat, lon }
}

/** Picks the reader for a file, and words what the user should know about the result. */
import type { ReadResult, SkippedRow } from '../core/read-result.ts'
import type { Track } from '../core/track.ts'
import { readCsv } from '../readers/csv.ts'
import { isFit } from '../readers/fit/decode.ts'
import { readFit } from '../readers/fit/read.ts'
import type { FileProblem } from '../view/scene.ts'

export type LoadedFile = { readonly name: string; readonly track: Track }

const ROWS_LISTED = 3

export async function readFile(file: File): Promise<{ rides: LoadedFile[]; problems: FileProblem[] }> {
  const buffer = await file.arrayBuffer().catch(() => undefined)
  const serious = (message: string) => ({ rides: [], problems: [{ file: file.name, message, isSerious: true }] })
  if (!buffer) return serious('could not be read')
  const bytes = new Uint8Array(buffer)
  if (isArchive(bytes)) return serious('refused, this file is compressed: unzip it, then add the file inside')
  const result = isFit(bytes) || /\.fit$/i.test(file.name) ? readFit(bytes) : readCsv(new TextDecoder().decode(bytes))
  const name = file.name.replace(/\.(csv|fit)$/i, '')
  return {
    rides: result.kind === 'loaded' ? [{ name, track: result.track }] : [],
    problems: messagesOf(result).map((message) => ({ file: file.name, ...message })),
  }
}

function isArchive([first, second]: Uint8Array): boolean {
  const isZip = first === 0x50 && second === 0x4b
  const isGzip = first === 0x1f && second === 0x8b
  return isZip || isGzip
}

export function messagesOf(result: ReadResult): Omit<FileProblem, 'file'>[] {
  const refusal = result.kind === 'refused' ? [`refused, ${result.reason}`] : []
  const warning = result.warning === undefined ? [] : [result.warning]
  const reasons = [...new Set(result.skipped.map(({ reason }) => reason))]
  const skipped = reasons.map((reason) =>
    describeSkipped(result.rowName, reason, result.skipped.filter((row) => row.reason === reason)),
  )
  return [
    ...[...refusal, ...warning].map((message) => ({ message, isSerious: true })),
    ...skipped.map((message) => ({ message, isSerious: false })),
  ]
}

function describeSkipped(rowName: string, reason: string, rows: readonly SkippedRow[]): string {
  const listed = rows.slice(0, ROWS_LISTED).map(({ row }) => String(row)).join(', ')
  const more = rows.length > ROWS_LISTED ? ` and ${String(rows.length - ROWS_LISTED)} more` : ''
  const plural = rows.length === 1 ? '' : 's'
  return `skipped ${String(rows.length)} ${rowName}${plural}, ${reason} (${rowName}${plural} ${listed}${more})`
}

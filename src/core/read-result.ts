/** What every reader returns: a track or a refusal, and an account of each row left out. */
import type { Track } from './track.ts'

export type SkippedRow = { readonly row: number; readonly reason: string }

export type ReadResult = {
  readonly rowName: 'line' | 'record'
  readonly skipped: readonly SkippedRow[]
  readonly warning: string | undefined
} & (
  | { readonly kind: 'loaded'; readonly track: Track }
  | { readonly kind: 'refused'; readonly reason: string }
)

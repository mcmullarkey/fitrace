/** The only module that touches Date. Converts between UTC text and Millis. */
import { millis, type Millis } from './units.ts'

const UTC_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/

export function parseUtc(text: string): Millis | undefined {
  if (!UTC_TIMESTAMP.test(text)) return undefined
  const parsed = Date.parse(text)
  if (Number.isNaN(parsed)) return undefined
  const isRealCalendarTime = new Date(parsed).toISOString().slice(0, 19) === text.slice(0, 19)
  return isRealCalendarTime ? millis(parsed) : undefined
}

export function formatUtc(time: Millis): string {
  return new Date(time).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC')
}

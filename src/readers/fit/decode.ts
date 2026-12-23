/** Decodes the FIT format down to the raw time and position of each record. Judges no values. */
export type RawRecord = {
  readonly time: number | undefined
  readonly lat: number | undefined
  readonly lon: number | undefined
}
export type Damage = 'CutShort' | 'WrongChecksum' | 'Unreadable'
export type Decoded = { readonly records: readonly RawRecord[]; readonly damage: Damage | undefined }

type Layout = {
  readonly isRecord: boolean
  readonly size: number
  readonly isLittleEndian: boolean
  readonly timeAt: number | undefined
  readonly latAt: number | undefined
  readonly lonAt: number | undefined
}
type Field = { readonly id: number; readonly at: number; readonly size: number; readonly type: number }

const SIGNATURE = 0x2e464954
const CHECKSUM_BYTES = 2
const RECORD_MESSAGE = 20
const UINT32 = 0x86
const SINT32 = 0x85
const NO_TIME = 0xffffffff
const NO_ANGLE = 0x7fffffff

export function isFit(bytes: Uint8Array): boolean {
  return hasSignature(viewOf(bytes), 0)
}

export function decodeFit(bytes: Uint8Array): Decoded {
  const view = viewOf(bytes)
  const records: RawRecord[] = []
  let start = 0
  while (start < bytes.length) {
    if (!hasSignature(view, start)) return { records, damage: 'Unreadable' }
    const bodyStart = start + view.getUint8(start)
    const bodyEnd = bodyStart + view.getUint32(start + 4, true)
    const end = bodyEnd + CHECKSUM_BYTES
    const isReadable = readMessages(view, bodyStart, Math.min(bodyEnd, bytes.length), records)
    if (end > bytes.length) return { records, damage: 'CutShort' }
    if (checksum(bytes.subarray(start, end)) !== 0) return { records, damage: 'WrongChecksum' }
    if (!isReadable) return { records, damage: 'Unreadable' }
    start = end
  }
  return { records, damage: undefined }
}

function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}

function hasSignature(view: DataView, start: number): boolean {
  return start + 12 <= view.byteLength && view.getUint8(start) >= 12 && view.getUint32(start + 8) === SIGNATURE
}

function readMessages(view: DataView, start: number, end: number, records: RawRecord[]): boolean {
  const layouts = new Map<number, Layout>()
  let clock: number | undefined
  let at = start
  while (at < end) {
    const head = view.getUint8(at)
    at += 1
    const hasShortTime = (head & 0x80) !== 0
    if (!hasShortTime && (head & 0x40) !== 0) {
      const defined = readLayout(view, at, end, (head & 0x20) !== 0)
      if (!defined) return false
      layouts.set(head & 0x0f, defined.layout)
      at = defined.next
      continue
    }
    const layout = layouts.get(hasShortTime ? (head >> 5) & 0x03 : head & 0x0f)
    if (!layout || at + layout.size > end) return false
    const time = hasShortTime ? advance(clock, head & 0x1f) : timeIn(view, at, layout)
    clock = time ?? clock
    if (layout.isRecord) {
      records.push({ time, lat: angleIn(view, at, layout.latAt, layout), lon: angleIn(view, at, layout.lonAt, layout) })
    }
    at += layout.size
  }
  return true
}

function readLayout(
  view: DataView,
  start: number,
  end: number,
  hasDeveloperFields: boolean,
): { layout: Layout; next: number } | undefined {
  if (start + 4 > end) return undefined
  const isLittleEndian = view.getUint8(start + 1) === 0
  const own = readFields(view, start + 4, end)
  const developer = own && hasDeveloperFields ? readFields(view, own.next, end) : { size: 0, next: own?.next ?? end }
  if (!own || !developer) return undefined
  const find = (id: number, type: number) =>
    own.fields.find((field) => field.id === id && field.type === type && field.size === 4)?.at
  const layout = {
    isRecord: view.getUint16(start + 2, isLittleEndian) === RECORD_MESSAGE,
    size: own.size + developer.size,
    isLittleEndian,
    timeAt: find(253, UINT32),
    latAt: find(0, SINT32),
    lonAt: find(1, SINT32),
  }
  return { layout, next: developer.next }
}

function readFields(view: DataView, start: number, end: number) {
  if (start >= end) return undefined
  const next = start + 1 + view.getUint8(start) * 3
  if (next > end) return undefined
  const fields: Field[] = []
  let size = 0
  for (let at = start + 1; at < next; at += 3) {
    const field = { id: view.getUint8(at), at: size, size: view.getUint8(at + 1), type: view.getUint8(at + 2) }
    fields.push(field)
    size += field.size
  }
  return { fields, size, next }
}

function timeIn(view: DataView, start: number, { timeAt, isLittleEndian }: Layout): number | undefined {
  const time = timeAt === undefined ? NO_TIME : view.getUint32(start + timeAt, isLittleEndian)
  return time === NO_TIME ? undefined : time
}

function angleIn(view: DataView, start: number, at: number | undefined, { isLittleEndian }: Layout): number | undefined {
  const angle = at === undefined ? NO_ANGLE : view.getInt32(start + at, isLittleEndian)
  return angle === NO_ANGLE ? undefined : angle
}

function advance(clock: number | undefined, lowBits: number): number | undefined {
  return clock === undefined ? undefined : clock + ((lowBits - clock) & 0x1f)
}

function checksum(bytes: Uint8Array): number {
  let crc = 0
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) === 0 ? crc >> 1 : (crc >> 1) ^ 0xa001
  }
  return crc
}

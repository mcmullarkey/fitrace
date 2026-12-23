/** Writes FIT files in the many layouts real devices use. Written from the format, not from the reader. */
import type { Track } from '../../src/core/track.ts'

export type FitRow = { readonly seconds: number; readonly lat?: number; readonly lon?: number }
export type FitLayout = {
  readonly headerSize?: 12 | 14
  readonly isBigEndian?: boolean
  readonly isPositionFirst?: boolean
  readonly hasCompressedTimes?: boolean
  readonly extraFieldSizes?: readonly number[]
  readonly developerFieldSizes?: readonly number[]
  readonly redefineEvery?: number
}

const FIT_EPOCH_SECONDS = 631_065_600
const NO_POSITION = 0x7fffffff
const RECORD = 20
const HEART_RATE_ZONE = 8

export function toFit(track: Track, layout: FitLayout = {}): Uint8Array<ArrayBuffer> {
  return fitFile(track.map(({ time, lat, lon }) => ({ seconds: fitSeconds(time), lat: semicircles(lat), lon: semicircles(lon) })), layout)
}

export function fitSeconds(unixMs: number): number {
  return unixMs / 1000 - FIT_EPOCH_SECONDS
}

export function semicircles(e7: number): number {
  return Math.round((e7 * 2 ** 31) / 1_800_000_000)
}

export function fitFile(rows: readonly FitRow[], layout: FitLayout = {}): Uint8Array<ArrayBuffer> {
  const { headerSize = 14, redefineEvery = Infinity } = layout
  const body: number[] = [...definition(3, HEART_RATE_ZONE, [[254, 2, 0x84]], [], false)]
  let clock: number | undefined
  rows.forEach((row, index) => {
    const isCompressed = layout.hasCompressedTimes === true && clock !== undefined && row.seconds >= clock && row.seconds - clock < 32
    if (index % redefineEvery === 0 || index === 0) {
      body.push(...recordDefinition(0, layout, true), ...recordDefinition(1, layout, false))
    }
    body.push(isCompressed ? 0x80 | (1 << 5) | (row.seconds & 31) : 0, ...recordBytes(row, layout, !isCompressed))
    if (index % 7 === 0) body.push(3, 0, 1)
    clock = row.seconds
  })
  return fitWithBody(body, headerSize)
}

export function fitWithBody(body: readonly number[], headerSize = 14): Uint8Array<ArrayBuffer> {
  const header = [headerSize, 0x20, ...number(2_100, 2, false), ...number(body.length, 4, false), 0x2e, 0x46, 0x49, 0x54]
  if (headerSize === 14) header.push(...number(checksum(header), 2, false))
  const content = [...header, ...body]
  return Uint8Array.from([...content, ...number(checksum(content), 2, false)])
}

function recordDefinition(local: number, layout: FitLayout, hasTime: boolean): number[] {
  const time: Field[] = hasTime ? [[253, 4, 0x86]] : []
  const position: Field[] = [[0, 4, 0x85], [1, 4, 0x85]]
  const extra = (layout.extraFieldSizes ?? []).map((size, index): Field => [40 + index, size, 0x0d])
  const fields = layout.isPositionFirst === true ? [...position, ...extra, ...time] : [...time, ...extra, ...position]
  return definition(local, RECORD, fields, layout.developerFieldSizes ?? [], layout.isBigEndian ?? false)
}

function recordBytes({ seconds, lat = NO_POSITION, lon = NO_POSITION }: FitRow, layout: FitLayout, hasTime: boolean): number[] {
  const isBigEndian = layout.isBigEndian ?? false
  const time = hasTime ? number(seconds, 4, isBigEndian) : []
  const position = [...number(lat, 4, isBigEndian), ...number(lon, 4, isBigEndian)]
  const extra = filler(layout.extraFieldSizes)
  const ordered = layout.isPositionFirst === true ? [...position, ...extra, ...time] : [...time, ...extra, ...position]
  return [...ordered, ...filler(layout.developerFieldSizes)]
}

type Field = [id: number, size: number, type: number]

function definition(local: number, global: number, fields: readonly Field[], developer: readonly number[], isBigEndian: boolean): number[] {
  const own = [0x40 | local, 0, isBigEndian ? 1 : 0, ...number(global, 2, isBigEndian), fields.length, ...fields.flat()]
  if (developer.length === 0) return own
  own[0] = 0x60 | local
  return [...own, developer.length, ...developer.flatMap((size, index) => [index, size, 0])]
}

function filler(sizes: readonly number[] = []): number[] {
  return sizes.flatMap((size) => Array.from({ length: size }, (_, index) => (index * 37 + size) & 255))
}

function number(value: number, size: number, isBigEndian: boolean): number[] {
  const bytes = Array.from({ length: size }, (_, index) => Math.floor((value >>> 0) / 2 ** (8 * index)) & 255)
  return isBigEndian ? bytes.reverse() : bytes
}

function checksum(bytes: Iterable<number>): number {
  const table = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400]
  let crc = 0
  for (const byte of bytes) {
    for (const nibble of [byte & 15, byte >> 4]) crc = (crc >> 4) ^ (table[(crc ^ nibble) & 15] ?? 0)
  }
  return crc
}

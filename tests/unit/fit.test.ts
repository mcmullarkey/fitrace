import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { messagesOf } from '../../src/app/read-file.ts'
import { isTrack, type Track } from '../../src/core/track.ts'
import { latE7, latFromSemicircles, lonE7, lonFromSemicircles, millis } from '../../src/core/units.ts'
import { readCsv } from '../../src/readers/csv.ts'
import { readFit } from '../../src/readers/fit/read.ts'
import { fitFile, fitWithBody, toFit, type FitLayout, type FitRow } from '../support/fit.ts'
import { loopRide, toCsv } from '../support/loops.ts'

const START = 1_000_000_000
const HERE = { lat: 600_000_000, lon: -2_000_000 }
const LAST_LON_IN_FIT = 1_799_999_998
const START_MS = 1_780_308_000_000

const anyLayout: fc.Arbitrary<FitLayout> = fc.record({
  headerSize: fc.constantFrom(12, 14),
  isBigEndian: fc.boolean(),
  isPositionFirst: fc.boolean(),
  hasCompressedTimes: fc.boolean(),
  extraFieldSizes: fc.array(fc.integer({ min: 1, max: 9 }), { maxLength: 4 }),
  developerFieldSizes: fc.array(fc.integer({ min: 1, max: 9 }), { maxLength: 3 }),
  redefineEvery: fc.integer({ min: 1, max: 5 }),
})

const anyWholeSecondTrack = fc
  .array(
    fc.record({
      step: fc.oneof(fc.integer({ min: 1, max: 40 }), fc.constantFrom(31, 32, 33, 100_000)),
      lat: fc.integer({ min: -900_000_000, max: 900_000_000 }),
      lon: fc.integer({ min: -1_800_000_000, max: LAST_LON_IN_FIT }),
    }),
    { minLength: 1, maxLength: 12 },
  )
  .map((rows) => {
    let time = START_MS
    return rows.map(({ step, lat, lon }) => {
      time += step * 1000
      return { time: millis(time), lat: latE7(lat), lon: lonE7(lon) }
    })
  })
  .filter((samples): samples is typeof samples & Track => isTrack(samples))

function samplesIn(bytes: Uint8Array): Track | readonly [] {
  const result = readFit(bytes)
  return result.kind === 'loaded' ? result.track : []
}

test('F1: every layout gives back exactly the ride that was written', async () => {
  await fc.assert(
    fc.property(anyWholeSecondTrack, anyLayout, (ride, layout) => {
      expect(readFit(toFit(ride, layout))).toEqual({
        kind: 'loaded',
        rowName: 'record',
        track: ride,
        skipped: [],
        warning: undefined,
      })
    }),
    { numRuns: 500 },
  )
})

test('F2: a file cut anywhere gives the start of the ride and a warning, and never a wrong position', async () => {
  await fc.assert(
    fc.property(anyWholeSecondTrack, anyLayout, (ride, layout) => {
      const whole = toFit(ride, layout)
      expect(readFit(whole.slice(0, 11))).toMatchObject({ reason: 'this is not a FIT file' })
      for (let length = 12; length < whole.length; length += 1) {
        const result = readFit(whole.slice(0, length))
        const samples = result.kind === 'loaded' ? result.track : []
        expect(samples).toEqual(ride.slice(0, samples.length))
        expect(result.warning).toContain('ends early')
      }
    }),
    { numRuns: 40 },
  )
})

test('F3: changing any one byte is always noticed', async () => {
  await fc.assert(
    fc.property(anyWholeSecondTrack, anyLayout, fc.nat(), fc.integer({ min: 1, max: 255 }), (ride, layout, place, change) => {
      const bytes = toFit(ride, layout)
      const at = place % bytes.length
      bytes[at] = (bytes[at] ?? 0) ^ change
      const result = readFit(bytes)
      expect(result.kind === 'refused' || result.warning !== undefined).toBe(true)
    }),
    { numRuns: 2_000 },
  )
})

test('F4: any bytes at all give an answer, not a crash', async () => {
  const signed = fc.uint8Array({ maxLength: 300 }).map((body) => {
    const size = [body.length & 255, body.length >> 8, 0, 0]
    return Uint8Array.from([12, 32, 0, 0, ...size, 0x2e, 0x46, 0x49, 0x54, ...body, 0, 0])
  })
  await fc.assert(
    fc.property(fc.oneof(signed, fc.uint8Array({ maxLength: 60 })), (bytes) => {
      expect(['loaded', 'refused']).toContain(readFit(bytes).kind)
    }),
    { numRuns: 5_000 },
  )
})

test('F5: every record becomes one sample or one skipped row', async () => {
  const angle = fc.option(fc.integer({ min: -(2 ** 31), max: 2 ** 31 - 2 }), { nil: undefined })
  const anyRow = fc
    .record({ seconds: fc.integer({ min: START, max: START + 9 }), lat: angle, lon: angle })
    .map(({ seconds, lat, lon }): FitRow => ({ seconds, ...(lat !== undefined && { lat }), ...(lon !== undefined && { lon }) }))
  await fc.assert(
    fc.property(fc.array(anyRow), anyLayout, (rows, layout) => {
      const result = readFit(fitFile(rows, layout))
      fc.pre(result.kind === 'loaded' || result.reason.includes('no GPS'))
      const samples = result.kind === 'loaded' ? result.track.length : 0
      expect(samples + result.skipped.length).toBe(rows.length)
    }),
  )
})

test('F6: angles convert as exact fractions, rounded to nearest with ties away from zero', async () => {
  const exactly = (semicircles: number): number => {
    const [top, bottom] = [BigInt(Math.abs(semicircles)) * 1_800_000_000n, 2n ** 31n]
    return Number((2n * top + bottom) / (2n * bottom)) * (semicircles < 0 ? -1 : 1) + 0
  }
  const edges = fc.constantFrom(0, 1, -1, 2 ** 21, -(2 ** 21), 2 ** 30, -(2 ** 30), 2 ** 30 + 1, 2 ** 31 - 2, -(2 ** 31))
  await fc.assert(
    fc.property(fc.oneof(edges, fc.integer({ min: -(2 ** 31), max: 2 ** 31 - 1 })), (semicircles) => {
      expect(lonFromSemicircles(semicircles)).toBe(exactly(semicircles))
      expect(latFromSemicircles(semicircles)).toBe(Math.abs(exactly(semicircles)) > 900_000_000 ? undefined : exactly(semicircles))
    }),
    { numRuns: 5_000 },
  )
})

test('joined files read as one ride, each with its own layout and clock', () => {
  const [first, second] = [loopRide({ laps: 1, startMs: START_MS }), loopRide({ laps: 1, startMs: START_MS + 1_000_000 })]
  const joined = Uint8Array.from([...toFit(first, { isBigEndian: true }), ...toFit(second, { hasCompressedTimes: true })])
  expect(samplesIn(joined)).toEqual([...first, ...second])
})

test('a wild time is dropped from a damaged file, but a checked file is believed', () => {
  const day = 24 * 60 * 60
  const rows = [0, day, 2 * day + 1, day + 1].map((later) => ({ seconds: START + later, ...HERE }))
  const whole = fitFile(rows)
  expect(readFit(whole)).toMatchObject({ track: { length: 3 }, skipped: [{ row: 4 }] })
  expect(readFit(whole.slice(0, -1))).toMatchObject({
    track: { length: 3 },
    skipped: [{ row: 3, reason: 'time jumps by more than a day in a damaged file' }],
  })
})

test.each([
  ['an undefined message', [0]],
  ['a definition with no fields listed', [0x40, 0, 0, 20, 0]],
  ['a definition cut inside its header', [0x40, 0, 0]],
])('%s makes the rest unreadable, even when the checksum is right', (_name, tail) => {
  expect(readFit(fitWithBody(tail)).warning).toContain('cannot be read')
})

test('a joined file cannot use the message definitions of the file before it', () => {
  const first = fitFile([{ seconds: START, ...HERE }])
  const result = readFit(Uint8Array.from([...first, ...fitWithBody([0, ...Array.from({ length: 12 }, () => 1)])]))
  expect(result).toMatchObject({ track: { length: 1 }, skipped: [] })
  expect(result.warning).toContain('cannot be read')
})

test.each([
  ['one byte', 1, 0x85],
  ['eight bytes', 8, 0x85],
  ['a floating-point number', 4, 0x88],
])('a latitude stored as %s is not misread as a position', (_name, size, type) => {
  const definition = [0x40, 0, 0, 20, 0, 3, 253, 4, 0x86, 1, 4, 0x85, 0, size, type]
  const row = [0, 0, 0, 0, 0x40, 1, 0, 0, 0, ...Array.from({ length: size }, () => 1)]
  const result = readFit(fitWithBody([...definition, ...row]))
  expect(result).toMatchObject({ kind: 'refused', skipped: [{ row: 1, reason: 'no GPS position' }], warning: undefined })
})

test('a header too small to be real is not a FIT file', () => {
  expect(readFit(fitWithBody([], 11))).toMatchObject({ reason: 'this is not a FIT file' })
})

test('leftover bytes after the last file are reported, and the ride is kept', () => {
  const ride = loopRide({ laps: 1, startMs: START_MS })
  const result = readFit(Uint8Array.from([...toFit(ride), 1, 2, 3]))
  expect(result).toMatchObject({ kind: 'loaded', track: { length: ride.length } })
  expect(result.warning).toContain('cannot be read')
})

test.each([
  [{ seconds: START + 1 }, 'no GPS position'],
  [{ seconds: START + 1, lat: 1 }, 'no GPS position'],
  [{ seconds: START, ...HERE }, 'time is not after the previous position'],
  [{ seconds: 0x0fffffff, ...HERE }, 'no date and time'],
  [{ seconds: 0xffffffff, ...HERE }, 'no date and time'],
  [{ seconds: START + 1, lat: 2 ** 30 + 12, lon: 0 }, 'latitude is out of range'],
])('skips and reports the record %j', (row, reason) => {
  const result = readFit(fitFile([{ seconds: START, ...HERE }, row]))
  expect(result).toMatchObject({ kind: 'loaded', track: { length: 1 }, skipped: [{ row: 2, reason }] })
})

test('the first and last moments with a calendar time are accepted', () => {
  const rows = [{ seconds: 0x10000000, ...HERE }, { seconds: 0xfffffffe, ...HERE }]
  expect(readFit(fitFile(rows))).toMatchObject({ track: { length: 2 }, skipped: [] })
})

test.each([
  [new Uint8Array(), 'this is not a FIT file'],
  [fitFile([]), 'it has no GPS positions'],
  [fitFile([{ seconds: START }]), 'it has no GPS positions'],
  [fitFile([{ seconds: START, lat: 0, lon: 2 ** 31 - 9 }, { seconds: START + 1, lat: 0, lon: -(2 ** 31) }]), 'the ride crosses 180° longitude'],
])('refuses file %#', (bytes, reason) => {
  expect(readFit(bytes)).toMatchObject({ kind: 'refused', reason })
})

test('a noisy ride reads the same from FIT as from CSV', () => {
  const ride = loopRide({ laps: 3, noiseMeters: 2, startMs: START_MS })
  const fromCsv = readCsv(toCsv(ride))
  expect(fromCsv).toMatchObject({ kind: 'loaded', track: samplesIn(toFit(ride)) })
})

test('many skipped rows with one reason become one message', () => {
  const rows = [{ seconds: START, ...HERE }, ...Array.from({ length: 500 }, (_, i) => ({ seconds: START + i + 1 }))]
  expect(messagesOf(readFit(fitFile(rows)))).toEqual([
    { message: 'skipped 500 records, no GPS position (records 2, 3, 4 and 497 more)', isSerious: false },
  ])
})

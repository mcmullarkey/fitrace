import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { readCsv } from '../../src/readers/csv.ts'

const HEADER = 'timestamp,lat,lon'
const at = (seconds: number) => `2026-06-01T10:00:${String(seconds).padStart(2, '0')}Z`

test('reads required columns in any order and ignores the rest', () => {
  const result = readCsv(`power,lon,timestamp,lat\n,-0.17,${at(0)},51.507\n`)
  expect(result).toEqual({
    kind: 'loaded',
    rowName: 'line',
    warning: undefined,
    track: [{ time: 1780308000000, lat: 515_070_000, lon: -1_700_000 }],
    skipped: [],
  })
})

test('accepts a byte order mark, Windows line endings and blank lines', () => {
  const result = readCsv(`\uFEFF${HEADER}\r\n${at(0)},1,2\r\n\r\n${at(1)},1,2\r\n`)
  expect(result).toMatchObject({ kind: 'loaded', track: { length: 2 }, skipped: [] })
})

test.each([
  ['1.23456784', 12_345_678],
  ['1.23456785', 12_345_679],
  ['-1.23456785', -12_345_679],
  ['-0.0', 0],
  ['90', 900_000_000],
])('latitude %s becomes %i', (text, lat) => {
  expect(readCsv(`${HEADER}\n${at(0)},${text},0`)).toMatchObject({ track: [{ lat }] })
})

test.each([
  [`${at(1)},1`, 'expected 3 fields, found 2'],
  [`${at(1)},"1",2`, 'quoted fields are not supported'],
  ['2026-02-30T10:00:00Z,1,2', 'timestamp is missing or invalid'],
  ['2026-06-01T10:00:01,1,2', 'timestamp is missing or invalid'],
  [`${at(1)},,2`, 'lat is missing or invalid'],
  [`${at(1)},90.0000001,2`, 'lat is missing or invalid'],
  [`${at(1)},1,1e2`, 'lon is missing or invalid'],
  [`${at(0)},1,2`, 'time is not after the previous row'],
])('skips and reports the row %s', (row, reason) => {
  expect(readCsv(`${HEADER}\n${at(0)},1,2\n${row}`)).toMatchObject({
    kind: 'loaded',
    track: { length: 1 },
    skipped: [{ row: 3, reason }],
  })
})

test.each([
  ['timestamp,lon\n', 'missing column: lat'],
  ['', 'missing column: timestamp, lat, lon'],
  [`${HEADER}\n`, 'no valid rows'],
  [`${HEADER}\n${at(0)},0,179\n${at(1)},0,-179`, 'the ride crosses 180° longitude'],
])('refuses the file %j', (text, reason) => {
  expect(readCsv(text)).toMatchObject({ kind: 'refused', reason })
})

test('P7: every non-blank row becomes one sample or one problem', async () => {
  const field = fc.constantFrom('', '1', '91', 'x', '"1"', '-179.5', '3,4')
  const row = fc.oneof(
    fc.constantFrom('', '  '),
    fc.tuple(fc.integer({ min: 0, max: 59 }).map(at), field, field).map((fields) => fields.join(',')),
  )
  await fc.assert(
    fc.property(fc.array(row), (rows) => {
      const result = readCsv([HEADER, ...rows].join('\n'))
      fc.pre(result.kind === 'loaded' || result.reason === 'no valid rows')
      const samples = result.kind === 'loaded' ? result.track.length : 0
      const nonBlank = rows.filter((text) => text.trim() !== '').length
      expect(samples + result.skipped.length).toBe(nonBlank)
    }),
  )
})

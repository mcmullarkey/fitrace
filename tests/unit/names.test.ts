import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { shortNames } from '../../src/app/names.ts'

test.each([
  [['ana-evening-ride', 'ben-evening-ride'], ['ana', 'ben']],
  [['ana-ride'], ['ana-ride']],
  [['rider-a', 'rider-b'], ['rider-a', 'rider-b']],
  [['ana_lap', 'juana_lap', 'bo_lap'], ['ana', 'juana', 'bo']],
  [['-ride', 'ana-ride'], ['-ride', 'ana-ride']],
  [['same-race', 'same-race'], ['same', 'same']],
])('%j becomes %j', (names, short) => {
  expect(shortNames(names)).toEqual(short)
})

test('different files keep different, non-empty names', async () => {
  const anyName = fc.stringMatching(/^[ab-]{1,6}$/)
  await fc.assert(
    fc.property(fc.uniqueArray(anyName, { minLength: 1, maxLength: 4 }), (names) => {
      const short = shortNames(names)
      expect(new Set(short).size).toBe(names.length)
      expect(short.every((name) => name.length > 0)).toBe(true)
    }),
  )
})

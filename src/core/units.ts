/** Checked integer units. A value of these types has already been validated. */
declare const unit: unique symbol

export type Millis = number & { readonly [unit]: 'Millis' }
export type LatE7 = number & { readonly [unit]: 'LatE7' }
export type LonE7 = number & { readonly [unit]: 'LonE7' }

const E7 = 10_000_000

const isMillis = (n: number): n is Millis => Number.isSafeInteger(n)
const isLatE7 = (n: number): n is LatE7 => Number.isSafeInteger(n) && Math.abs(n) <= 90 * E7
const isLonE7 = (n: number): n is LonE7 => Number.isSafeInteger(n) && Math.abs(n) <= 180 * E7

export function millis(n: number): Millis {
  if (!isMillis(n)) throw new RangeError(`${String(n)} is not a whole number of milliseconds`)
  return n
}

export function latE7(n: number): LatE7 {
  if (!isLatE7(n)) throw new RangeError(`${String(n)} is not a latitude in 1e-7 degrees`)
  return n
}

export function lonE7(n: number): LonE7 {
  if (!isLonE7(n)) throw new RangeError(`${String(n)} is not a longitude in 1e-7 degrees`)
  return n
}

export function parseLat(text: string): LatE7 | undefined {
  const n = parseE7(text)
  return n !== undefined && isLatE7(n) ? n : undefined
}

export function parseLon(text: string): LonE7 | undefined {
  const n = parseE7(text)
  return n !== undefined && isLonE7(n) ? n : undefined
}

export function toDegrees(coordinate: LatE7 | LonE7): number {
  return coordinate / E7
}

export function formatDegrees(coordinate: LatE7 | LonE7): string {
  return toDegrees(coordinate).toFixed(7)
}

function parseE7(text: string): number | undefined {
  const match = /^(-?)(\d{1,3})(?:\.(\d+))?$/.exec(text)
  if (!match) return undefined
  const [, sign, whole = '', fraction = ''] = match
  const digits = fraction.padEnd(8, '0')
  const roundUp = Number(digits.charAt(7)) >= 5 ? 1 : 0
  const magnitude = Number(whole) * E7 + Number(digits.slice(0, 7)) + roundUp
  return sign === '-' && magnitude !== 0 ? -magnitude : magnitude
}

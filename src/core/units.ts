/** Checked integer units. A value of these types has already been validated. */
declare const unit: unique symbol

//@ type int
export type Millis = number & { readonly [unit]: 'Millis' }
//@ type int
export type Seconds = number & { readonly [unit]: 'Seconds' }
//@ type int
export type LatE7 = number & { readonly [unit]: 'LatE7' }
//@ type int
export type LonE7 = number & { readonly [unit]: 'LonE7' }

const E7 = 10_000_000
const E7_PER_SEMICIRCLE = { times: 3_515_625, over: 2 ** 22 }
const TEN_THOUSAND_YEARS_IN_SECONDS = 315_576_000_000

const isMillis = (n: number): n is Millis => Number.isSafeInteger(n)
const isSeconds = (n: number): n is Seconds =>
  Number.isSafeInteger(n) && Math.abs(n) <= TEN_THOUSAND_YEARS_IN_SECONDS
const isLatE7 = (n: number): n is LatE7 => Number.isSafeInteger(n) && Math.abs(n) <= 90 * E7
const isLonE7 = (n: number): n is LonE7 => Number.isSafeInteger(n) && Math.abs(n) <= 180 * E7

export function millis(n: number): Millis {
  const whole = withoutNegativeZero(n)
  if (!isMillis(whole)) throw new RangeError(`${String(n)} is not a whole number of milliseconds`)
  return whole
}

export function seconds(n: number): Seconds {
  const whole = withoutNegativeZero(n)
  if (!isSeconds(whole)) throw new RangeError(`${String(n)} is not a usable number of seconds`)
  return whole
}

export function latE7(n: number): LatE7 {
  const whole = withoutNegativeZero(n)
  if (!isLatE7(whole)) throw new RangeError(`${String(n)} is not a latitude in 1e-7 degrees`)
  return whole
}

export function lonE7(n: number): LonE7 {
  const whole = withoutNegativeZero(n)
  if (!isLonE7(whole)) throw new RangeError(`${String(n)} is not a longitude in 1e-7 degrees`)
  return whole
}

export function parseSeconds(text: string): Seconds | undefined {
  const n = /^[+-]?\d+$/.test(text) ? withoutNegativeZero(Number(text)) : undefined
  return n !== undefined && isSeconds(n) ? n : undefined
}

export function parseLat(text: string): LatE7 | undefined {
  const n = parseE7(text)
  return n !== undefined && isLatE7(n) ? n : undefined
}

export function parseLon(text: string): LonE7 | undefined {
  const n = parseE7(text)
  return n !== undefined && isLonE7(n) ? n : undefined
}

export function latFromSemicircles(semicircles: number): LatE7 | undefined {
  const n = semicirclesToE7(semicircles)
  return isLatE7(n) ? n : undefined
}

export function lonFromSemicircles(semicircles: number): LonE7 {
  return lonE7(semicirclesToE7(semicircles))
}

export function toDegrees(coordinate: LatE7 | LonE7): number {
  return coordinate / E7
}

export function formatDegrees(coordinate: LatE7 | LonE7): string {
  return toDegrees(coordinate).toFixed(7)
}

function semicirclesToE7(semicircles: number): number {
  const exact = (Math.abs(semicircles) * E7_PER_SEMICIRCLE.times) / E7_PER_SEMICIRCLE.over
  return withoutNegativeZero(Math.sign(semicircles) * Math.round(exact))
}

function parseE7(text: string): number | undefined {
  const match = /^(-?)(\d{1,3})(?:\.(\d+))?$/.exec(text)
  if (!match) return undefined
  const [, sign, whole = '', fraction = ''] = match
  const digits = fraction.padEnd(8, '0')
  const roundUp = Number(digits.charAt(7)) >= 5 ? 1 : 0
  const magnitude = Number(whole) * E7 + Number(digits.slice(0, 7)) + roundUp
  return withoutNegativeZero(sign === '-' ? -magnitude : magnitude)
}

function withoutNegativeZero(n: number): number {
  return n === 0 ? 0 : n
}

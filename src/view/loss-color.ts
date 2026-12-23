/** Orange for time lost, blue for time gained, grey for even. */
type Rgb = readonly [number, number, number]

const EVEN: Rgb = [176, 182, 188]
const LOST: Rgb = [200, 66, 0]
const GAINED: Rgb = [20, 104, 214]

export const COURSE_COLOR = '#8d97a1'
export const SPOT_COLOR = '#b83c00'
export const UNKNOWN_COLOR = '#5b6570'

export function lossColor(share: number): string {
  const target = share > 0 ? LOST : GAINED
  const strength = Math.min(1, Math.abs(share))
  const mixed = EVEN.map((even, index) => Math.round(even + ((target[index] ?? even) - even) * strength))
  return `rgb(${mixed.join(' ')})`
}

/** Orange for time lost, blue for time gained, grey for even. */
type Rgb = readonly [number, number, number]

const EVEN: Rgb = [176, 182, 188]
const LOST: Rgb = [200, 66, 0]
const GAINED: Rgb = [20, 104, 214]

export const COURSE_COLOR = '#8d97a1'
export const UNKNOWN_COLOR = '#5b6570'

const LOSS_HEAT: readonly Rgb[] = [[236, 150, 84], [200, 66, 0], [84, 20, 0]]
const GAIN_HEAT: readonly Rgb[] = [[134, 178, 232], [20, 104, 214], [6, 34, 96]]

export function heatOf(intensity: number): number {
  return Math.min(1, Math.max(0, intensity) / 2)
}

export function heatColor(intensity: number, isGain: boolean): string {
  const [low, middle, high] = isGain ? GAIN_HEAT : LOSS_HEAT
  const heat = heatOf(intensity) * 2
  const [from, to] = heat < 1 ? [low, middle] : [middle, high]
  return mix(from ?? EVEN, to ?? EVEN, heat % 1 === 0 && heat > 1 ? 1 : heat % 1)
}

export function lossColor(share: number): string {
  const target = share > 0 ? LOST : GAINED
  const strength = Math.min(1, Math.abs(share))
  return mix(EVEN, target, strength)
}

function mix(from: Rgb, to: Rgb, share: number): string {
  return `rgb(${from.map((value, index) => Math.round(value + ((to[index] ?? value) - value) * share)).join(' ')})`
}

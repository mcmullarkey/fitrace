/** The time gap around the course. Drag across it to measure any stretch. */
import { button, element, signedDuration } from './dom.ts'
import type { ComparisonScene, CourseRange, Scene } from './scene.ts'

type Result = NonNullable<ComparisonScene['result']>

const WIDTH = 1_000
const HEIGHT = 100
const SVG = 'http://www.w3.org/2000/svg'

export type ChartEvents = {
  readonly onMeasure: (range: CourseRange) => void
  readonly onClear: () => void
}

export function createChart(card: HTMLElement, { onMeasure, onClear }: ChartEvents) {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', `0 0 ${String(WIDTH)} ${String(HEIGHT)}`)
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.dataset['chart'] = ''
  svg.role = 'img'
  const selected = element('span', 'selection')
  selected.dataset['selection'] = ''
  const clear = button('quiet', onClear, 'Show whole course')
  clear.dataset['clear'] = ''
  const prompt = element('span', 'note', 'Drag across the chart to measure any stretch')
  const finish = element('span', '')
  const total = element('strong', '')
  card.append(
    element('header', 'chart-title', element('h2', '', 'Time gap around the course'), prompt, selected, clear),
    element('div', 'plot', svg, total),
    element('footer', 'axis', element('span', '', 'Start line'), finish),
  )

  let pieces = 0
  let anchor: number | undefined
  const pointAt = (event: PointerEvent) => {
    const { left, width } = svg.getBoundingClientRect()
    return Math.round(Math.min(1, Math.max(0, (event.clientX - left) / width)) * pieces)
  }
  svg.addEventListener('pointerdown', (event) => {
    if (event.button === 0) anchor = pointAt(event)
  })
  window.addEventListener('pointermove', (event) => {
    if (anchor === undefined) return
    const here = pointAt(event)
    if (here !== anchor) onMeasure({ from: Math.min(anchor, here), to: Math.max(anchor, here) })
  })
  for (const ending of ['pointerup', 'pointercancel']) {
    window.addEventListener(ending, () => { anchor = undefined })
  }

  const band = shape('rect', 'band')
  band.setAttribute('height', String(HEIGHT))
  const curve = document.createElementNS(SVG, 'g')
  svg.append(band, curve)

  let drawn: Result | undefined
  return ({ comparison, selection }: Scene) => {
    const result = comparison?.result
    card.hidden = !result
    if (!result) return
    if (result !== drawn) {
      drawn = result
      pieces = result.gap.length - 1
      curve.replaceChildren(...curveOf(result.gap))
      svg.ariaLabel = `Time gap from the start line to ${String(result.meters)} m, ending at ${signedDuration(result.lost)}`
      finish.textContent = `${String(result.meters)} m`
      total.textContent = signedDuration(result.lost)
      total.className = result.lost < 0 ? 'gained' : 'lost'
    }
    for (const part of [selected, clear]) part.hidden = !selection
    prompt.hidden = selection !== undefined
    band.setAttribute('x', String(((selection?.from ?? 0) / pieces) * WIDTH))
    band.setAttribute('width', String((((selection?.to ?? 0) - (selection?.from ?? 0)) / pieces) * WIDTH))
    if (!selection) return
    const amount = selection.isKnown ? signedDuration(selection.lost) : "can't compare: off course or no data"
    selected.textContent = `${String(selection.fromMeters)}–${String(selection.toMeters)} m ${amount}`
  }
}

function curveOf(gap: Result['gap']): SVGElement[] {
  const highest = Math.max(1_000, ...gap)
  const lowest = Math.min(0, ...gap)
  const y = (ms: number) => 4 + ((highest - ms) / (highest - lowest)) * (HEIGHT - 8)
  const x = (index: number) => (index / (gap.length - 1)) * WIDTH
  const line = (clip: (ms: number) => number) => gap.map((ms, i) => `${x(i).toFixed(1)},${y(clip(ms)).toFixed(2)}`).join(' L')
  const area = (className: string, clip: (ms: number) => number) => {
    const part = shape('path', className)
    part.setAttribute('d', `M0,${String(y(0))} L${line(clip)} L${String(WIDTH)},${String(y(0))} Z`)
    return part
  }
  const zero = shape('path', 'zero')
  zero.setAttribute('d', `M0,${String(y(0))} H${String(WIDTH)}`)
  const edge = shape('path', 'edge')
  edge.setAttribute('d', `M${line((ms) => ms)}`)
  return [area('lost', (ms) => Math.max(0, ms)), area('gained', (ms) => Math.min(0, ms)), zero, edge]
}

function shape(name: 'path' | 'rect', className: string): SVGElement {
  const created = document.createElementNS(SVG, name)
  created.setAttribute('class', className)
  return created
}

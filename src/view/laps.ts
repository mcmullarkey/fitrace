/** The comparison view: choose two laps, and measure any stretch by typing or dragging. */
import { button, element, signedDuration } from './dom.ts'
import { headlineOf } from './headline.ts'
import type { ComparisonResult, CourseRange, Pair, Scene } from './scene.ts'

export type LapsEvents = {
  readonly onPair: (pair: Pair) => void
  readonly onMeasure: (range: CourseRange) => void
  readonly onClear: () => void
}

export function createLaps(container: HTMLElement, { onPair, onMeasure, onClear }: LapsEvents) {
  const mine = element('select', '')
  const theirs = element('select', '')
  for (const select of [mine, theirs]) {
    select.addEventListener('change', () => { onPair({ mine: mine.value, theirs: theirs.value }) })
  }
  const answer = element('div', '')
  const from = metersBox('Measure from, in meters')
  const to = metersBox('Measure to, in meters')
  const selected = element('p', 'selection')
  selected.dataset['selection'] = ''
  const clear = button('secondary', onClear, 'Clear')
  clear.dataset['clear'] = ''
  container.append(
    element('label', 'field', 'Compare', mine),
    element('label', 'field', 'With', theirs),
    answer,
    element('h2', '', 'Measure a stretch'),
    element('div', 'range', 'From', from, 'to', to, 'm'),
    selected,
    clear,
  )

  let drawn: ComparisonResult | undefined
  for (const box of [from, to]) {
    box.addEventListener('change', () => {
      const range = drawn && rangeBetween(from.value, to.value, drawn)
      if (range) onMeasure(range)
    })
  }

  return ({ view, comparison, selection }: Scene) => {
    const result = comparison?.result
    container.hidden = view !== 'Laps' || !result
    if (!comparison || !result) return
    if (result !== drawn) {
      drawn = result
      for (const select of [mine, theirs]) {
        select.replaceChildren(...comparison.choices.map(({ id, label }) => new Option(label, id)))
      }
      mine.value = result.pair.mine
      theirs.value = result.pair.theirs
      answer.replaceChildren(headlineOf(result))
      from.value = '0'
      to.value = String(result.meters)
    }
    for (const part of [selected, clear]) part.hidden = !selection
    if (!selection) return
    from.value = String(selection.fromMeters)
    to.value = String(selection.toMeters)
    const amount = selection.isKnown ? signedDuration(selection.lost) : "can't compare: off course or no data"
    selected.textContent = `${from.value}–${to.value} m ${amount}`
  }
}

function metersBox(label: string): HTMLInputElement {
  const box = element('input', '')
  box.type = 'number'
  box.min = '0'
  box.ariaLabel = label
  return box
}

function rangeBetween(from: string, to: string, { meters, gap }: ComparisonResult): CourseRange | undefined {
  const pieces = gap.length - 1
  const pointAt = (text: string) => Math.round((Math.min(meters, Math.max(0, Number(text))) / meters) * pieces)
  const range = { from: pointAt(from), to: pointAt(to) }
  return from !== '' && to !== '' && range.from < range.to ? range : undefined
}

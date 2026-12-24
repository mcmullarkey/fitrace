/** Pick any stretch of the course: drag on the map or chart, or move its two ends here. */
import { breakdownOf, rateOf } from './breakdown.ts'
import { element, signedDuration } from './dom.ts'
import { headlineOf } from './headline.ts'
import type { ComparisonResult, CourseRange, HotSpot, Scene } from './scene.ts'

export type PickEvents = {
  readonly onPick: (range: CourseRange) => void
  readonly onPicked: () => void
}

export function createStretch(container: HTMLElement, { onPick, onPicked }: PickEvents) {
  const answer = element('div', 'answer')
  const [start, end] = [endSlider('Start'), endSlider('End')]
  const keys = element('p', 'note key-hint', 'Click a dot, then press ', element('kbd', '', '←'), ' or ', element('kbd', '', '→'), ' for fine control.')
  container.append(answer, element('div', 'ends', start.row, end.row, keys))

  start.slider.addEventListener('input', () => {
    const from = Math.min(start.slider.valueAsNumber, Number(start.slider.max) - 1)
    onPick({ from, to: Math.max(end.slider.valueAsNumber, from + 1) })
  })
  end.slider.addEventListener('input', () => {
    const to = Math.max(end.slider.valueAsNumber, 1)
    onPick({ from: Math.min(start.slider.valueAsNumber, to - 1), to })
  })
  for (const { slider } of [start, end]) slider.addEventListener('change', onPicked)

  return ({ view, comparison, selection }: Scene) => {
    const result = comparison?.result
    container.hidden = view !== 'Stretch' || !result
    if (container.hidden || !result) return
    const last = result.course.length - 1
    start.show(selection?.from ?? 0, last, selection?.fromMeters ?? 0)
    end.show(selection?.to ?? last, last, selection?.toMeters ?? result.meters)
    answer.replaceChildren(...(selection ? answerFor(result, selection) : [invitation()]))
  }
}

function invitation(): HTMLElement {
  return element(
    'div',
    'invitation',
    element('h2', '', 'Which part of the course do you want to look at?'),
    element('p', '', 'Press anywhere on the course and drag along it. The map zooms in when you let go.'),
    element('p', 'note', 'You can also drag across the chart below, or move the two ends here.'),
  )
}

function answerFor(result: ComparisonResult, stretch: HotSpot): HTMLElement[] {
  const { fromMeters, toMeters, lost, isKnown } = stretch
  const place = `${String(fromMeters)}–${String(toMeters)} m`
  const summary = element('p', 'selection', [place, ...rateOf(stretch)].join(' · '))
  summary.dataset['selection'] = isKnown ? `${place} ${signedDuration(lost)}` : place
  return [...(isKnown ? [headlineOf({ ...result, lost })] : []), summary, breakdownOf(stretch)]
}

function endSlider(name: string) {
  const slider = element('input', '')
  slider.type = 'range'
  slider.min = '0'
  slider.ariaLabel = `${name} of the stretch`
  const place = element('output', '')
  return {
    slider,
    row: element('label', 'end', element('span', '', name), slider, place),
    show: (point: number, last: number, meters: number) => {
      slider.max = String(last)
      slider.value = String(point)
      slider.ariaValueText = `${String(meters)} m from the start line`
      place.textContent = `${String(meters)} m`
    },
  }
}

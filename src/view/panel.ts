/** The side panel: file picker, selected time, legend, problems and tile switch. */
import { formatUtc } from '../core/time.ts'
import { SLIDER_STEP_MS } from '../core/timeline.ts'
import { millis, type Millis } from '../core/units.ts'
import { createLegend, type OnOffset } from './legend.ts'
import { createLosses, type LossEvents } from './losses.ts'
import type { Playhead, Scene } from './scene.ts'

export type PanelEvents = LossEvents & {
  readonly onFiles: (files: readonly File[]) => void
  readonly onTime: (time: Millis) => void
  readonly onOffset: OnOffset
  readonly onShowTiles: (show: boolean) => void
}

export function createPanel(container: HTMLElement, events: PanelEvents): (scene: Scene) => void {
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = '.csv,text/csv'
  picker.multiple = true
  picker.addEventListener('change', () => {
    events.onFiles([...(picker.files ?? [])])
    picker.value = ''
  })

  const tiles = document.createElement('input')
  tiles.type = 'checkbox'
  tiles.dataset['tiles'] = ''
  tiles.addEventListener('change', () => {
    events.onShowTiles(tiles.checked)
  })

  const time = document.createElement('output')
  time.dataset['time'] = ''
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.step = String(SLIDER_STEP_MS)
  slider.addEventListener('input', () => {
    events.onTime(millis(slider.valueAsNumber))
  })
  const hint = document.createElement('p')
  hint.id = 'slider-hint'
  hint.append('Click the slider dot, then press ', key('←'), ' or ', key('→'), ' to move 1 second.')
  slider.setAttribute('aria-describedby', hint.id)
  const timeControl = document.createElement('section')
  timeControl.append(labeled('Time', time, slider), hint)
  const legend = document.createElement('ul')
  legend.className = 'legend'
  const showLegend = createLegend(legend, events.onOffset)
  const offsetHint = document.createElement('p')
  offsetHint.textContent = 'An offset of 5 shows that rider 5 seconds later; -5, earlier.'
  const losses = document.createElement('section')
  losses.dataset['losses'] = ''
  const showLosses = createLosses(losses, events)
  const problems = document.createElement('ul')
  problems.dataset['problems'] = ''
  problems.role = 'status'

  const title = document.createElement('h1')
  title.textContent = 'fitrace'
  const privacy = document.createElement('p')
  privacy.textContent =
    'Rides stay in your browser. Street tiles come from OpenStreetMap, which sees the area you view.'

  container.append(
    title,
    labeled('Add rides (CSV)', picker),
    losses,
    timeControl,
    legend,
    offsetHint,
    problems,
    labeled('Street tiles', tiles),
    privacy,
  )

  return (scene) => {
    tiles.checked = scene.showTiles
    timeControl.hidden = scene.playhead === undefined
    if (scene.playhead) showPlayhead(scene.playhead, slider, time)
    offsetHint.hidden = scene.riders.length === 0
    showLegend(scene.riders)
    showLosses(scene.comparison)
    problems.replaceChildren(
      ...scene.problems.map(({ file, message }) => listItem(`${file}: ${message}`)),
    )
  }
}

function showPlayhead(
  { timeline, time }: Playhead,
  slider: HTMLInputElement,
  output: HTMLOutputElement,
): void {
  slider.min = String(timeline.start)
  slider.max = String(timeline.end)
  slider.value = String(time)
  slider.ariaValueText = formatUtc(time)
  output.textContent = formatUtc(time)
}

function key(name: string): HTMLElement {
  const element = document.createElement('kbd')
  element.textContent = name
  return element
}

function labeled(text: string, ...controls: HTMLElement[]): HTMLLabelElement {
  const label = document.createElement('label')
  label.append(text, ...controls)
  return label
}

function listItem(...content: (Node | string)[]): HTMLLIElement {
  const item = document.createElement('li')
  item.append(...content)
  return item
}

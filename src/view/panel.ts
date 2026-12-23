/** The side panel: file picker, selected time, legend, problems and tile switch. */
import type { Position } from '../core/position.ts'
import { formatUtc } from '../core/time.ts'
import { colorOf, type Scene } from './scene.ts'

export type PanelEvents = {
  readonly onFiles: (files: readonly File[]) => void
  readonly onShowTiles: (show: boolean) => void
}

const STATUS_WORDS: Record<Position['status'], string> = {
  NotStarted: 'Not started',
  Live: 'Live',
  Gap: 'No data',
  Finished: 'Finished',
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
  const legend = document.createElement('ul')
  legend.className = 'legend'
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
    time,
    legend,
    problems,
    labeled('Street tiles', tiles),
    privacy,
  )

  return (scene) => {
    tiles.checked = scene.showTiles
    time.textContent = scene.time === undefined ? '' : formatUtc(scene.time)
    legend.replaceChildren(
      ...scene.riders.map(({ name, position }, index) => {
        const swatch = document.createElement('span')
        swatch.className = 'swatch'
        swatch.style.backgroundColor = colorOf(index)
        return listItem(swatch, `${name} · ${STATUS_WORDS[position.status]}`)
      }),
    )
    problems.replaceChildren(
      ...scene.problems.map(({ file, message }) => listItem(`${file}: ${message}`)),
    )
  }
}

function labeled(text: string, control: HTMLElement): HTMLLabelElement {
  const label = document.createElement('label')
  label.append(text, control)
  return label
}

function listItem(...content: (Node | string)[]): HTMLLIElement {
  const item = document.createElement('li')
  item.append(...content)
  return item
}

/** Everything about getting rides in: the picker, dropping files, problems and settings. */
import { button, element } from './dom.ts'
import type { Scene } from './scene.ts'

export type LoaderEvents = {
  readonly onFiles: (files: readonly File[]) => void
  readonly onShowTiles: (show: boolean) => void
}

export function createLoader(card: HTMLElement, { onFiles, onShowTiles }: LoaderEvents) {
  const picker = element('input', 'visually-hidden')
  picker.type = 'file'
  picker.accept = '.csv,text/csv'
  picker.multiple = true
  picker.tabIndex = -1
  picker.ariaLabel = 'Ride files'
  picker.addEventListener('change', () => {
    onFiles([...(picker.files ?? [])])
    picker.value = ''
  })
  const add = button('primary', () => { picker.click() }, 'Add rides')
  acceptDrops(onFiles)

  const intro = element(
    'div',
    'intro',
    element('h2', '', 'See where the time went'),
    element('p', '', 'Drop in two rides of the same course, yours or a rival’s, or one ride with several laps. Each file needs timestamp, lat and lon columns.'),
  )

  const tiles = element('input', '')
  tiles.type = 'checkbox'
  tiles.dataset['tiles'] = ''
  tiles.addEventListener('change', () => { onShowTiles(tiles.checked) })
  const settings = element(
    'details',
    'settings',
    element('summary', '', 'Map and privacy'),
    element('label', 'switch', tiles, 'Street map'),
    element('p', 'note', 'Rides stay in your browser. The street map comes from OpenStreetMap, which sees the area you view.'),
  )
  settings.open = true

  const problems = element('ul', 'problems')
  problems.dataset['problems'] = ''
  problems.role = 'status'

  const dropHint = element('p', 'drop-hint', 'Drop CSV files anywhere on this page')
  intro.append(dropHint)

  card.append(element('header', 'brand', element('h1', '', 'fitrace'), add, picker), intro, problems, settings)

  return ({ riders, showTiles, problems: found }: Scene) => {
    tiles.checked = showTiles
    if (riders.length > 0 && !intro.hidden) settings.open = false
    intro.hidden = riders.length > 0
    problems.hidden = found.length === 0
    problems.replaceChildren(...found.map(({ file, message }) => element('li', '', `${file}: ${message}`)))
  }
}

function acceptDrops(onFiles: LoaderEvents['onFiles']): void {
  const { body } = document
  body.addEventListener('dragover', (event) => {
    event.preventDefault()
    body.classList.add('dropping')
  })
  body.addEventListener('dragleave', (event) => {
    if (event.relatedTarget === null) body.classList.remove('dropping')
  })
  body.addEventListener('drop', (event) => {
    event.preventDefault()
    body.classList.remove('dropping')
    onFiles([...(event.dataTransfer?.files ?? [])])
  })
}

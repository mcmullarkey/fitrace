/** The first screen, and the two ways to add files: picking and dropping. */
import { button, element } from './dom.ts'
import type { Scene } from './scene.ts'
import { createTilesSwitch, type OnShowTiles } from './tiles-switch.ts'

export type OnFiles = (files: readonly File[]) => void

export function createPicker(onFiles: OnFiles): { input: HTMLInputElement; pick: () => void } {
  const input = element('input', 'visually-hidden')
  input.type = 'file'
  if (!matchMedia('(pointer: coarse)').matches) input.accept = '.fit,.csv,text/csv'
  input.multiple = true
  input.tabIndex = -1
  input.ariaLabel = 'Ride files'
  input.addEventListener('change', () => {
    onFiles([...(input.files ?? [])])
    input.value = ''
  })
  return { input, pick: () => { input.click() } }
}

export function createIntro(container: HTMLElement, pick: () => void, onShowTiles: OnShowTiles) {
  const tiles = createTilesSwitch(onShowTiles)
  container.append(
    element('h1', '', 'See where the time went'),
    element('p', '', 'Add two rides of the same course, yours or a rival’s, or one ride with several laps.'),
    button('primary', pick, 'Choose ride files'),
    element('p', 'note', 'Or drop them anywhere on this page. FIT files from a bike computer work, and so do CSV files with timestamp, lat and lon columns.'),
    tiles.control,
  )
  return (scene: Scene) => {
    container.hidden = scene.riders.length > 0
    tiles.show(scene)
  }
}

export function acceptDrops(onFiles: OnFiles): void {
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

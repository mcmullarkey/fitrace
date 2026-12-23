/** The settings panel: street map, rider timing, and starting over. */
import { button, element } from './dom.ts'
import type { Scene } from './scene.ts'
import { createTilesSwitch, type OnShowTiles } from './tiles-switch.ts'
import { createTiming, type OnOffset } from './timing.ts'

export type SettingsEvents = {
  readonly onShowTiles: OnShowTiles
  readonly onOffset: OnOffset
  readonly onStartOver: () => void
}

export function createSettings(dialog: HTMLDialogElement, { onShowTiles, onOffset, onStartOver }: SettingsEvents) {
  const tiles = createTilesSwitch(onShowTiles)
  const rows = element('ul', 'timing')
  rows.dataset['timing'] = ''
  const showTiming = createTiming(rows, onOffset)
  const startOver = button('secondary', () => {
    dialog.close()
    onStartOver()
  }, 'Remove all rides')
  startOver.dataset['startOver'] = ''
  dialog.ariaLabel = 'Settings'
  dialog.append(
    element('header', 'dialog-title', element('h2', '', 'Settings'), button('primary', () => { dialog.close() }, 'Done')),
    element('h3', '', 'Map'),
    tiles.control,
    element('h3', '', 'Rider timing'),
    element('p', 'note', 'Change this only if a device’s clock was wrong. It affects the replay, not where time was lost. A minus sign means earlier.'),
    rows,
    element('h3', '', 'Rides'),
    startOver,
  )
  return (scene: Scene) => {
    tiles.show(scene)
    showTiming(scene)
  }
}

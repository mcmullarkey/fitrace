/** The street map switch, with what turning it on reveals. */
import { element } from './dom.ts'
import type { Scene } from './scene.ts'

export type OnShowTiles = (show: boolean) => void

export function createTilesSwitch(onShowTiles: OnShowTiles) {
  const box = element('input', '')
  box.type = 'checkbox'
  box.dataset['tiles'] = ''
  box.addEventListener('change', () => { onShowTiles(box.checked) })
  const note = 'Your rides never leave this browser. The street map comes from OpenStreetMap, which sees the area you view.'
  return {
    control: element('div', 'tiles', element('label', 'switch', box, 'Show street map'), element('p', 'note', note)),
    show: ({ showTiles }: Scene) => { box.checked = showTiles },
  }
}

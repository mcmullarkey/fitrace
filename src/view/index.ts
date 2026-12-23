/** Lays out the page and redraws all of it from one scene. */
import { createMap } from './map.ts'
import { createPanel, type PanelEvents } from './panel.ts'
import type { Scene } from './scene.ts'
import './style.css'

export function createView(events: Omit<PanelEvents, 'onSpot'>): (scene: Scene) => void {
  const panel = document.createElement('aside')
  const map = document.createElement('main')
  document.body.append(panel, map)
  const { showOnMap, zoomTo } = createMap(map)
  const showInPanel = createPanel(panel, { ...events, onSpot: ({ path }) => { zoomTo(path) } })
  return (scene) => {
    showInPanel(scene)
    showOnMap(scene)
  }
}

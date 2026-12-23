/** Lays out the page and redraws all of it from one scene. */
import { createMap } from './map.ts'
import { createPanel, type PanelEvents } from './panel.ts'
import type { Scene } from './scene.ts'
import './style.css'

export function createView(events: PanelEvents): (scene: Scene) => void {
  const panel = document.createElement('aside')
  const map = document.createElement('main')
  document.body.append(panel, map)
  const renderers = [createPanel(panel, events), createMap(map)]
  return (scene) => {
    for (const render of renderers) render(scene)
  }
}

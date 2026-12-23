/** Lays floating cards over a full-screen map and redraws all of it from one scene. */
import type { Millis } from '../core/units.ts'
import { createChart } from './chart.ts'
import { element } from './dom.ts'
import { createLegend, type OnOffset } from './legend.ts'
import { createLoader, type LoaderEvents } from './loader.ts'
import { createLosses, type LossEvents } from './losses.ts'
import { createMap } from './map.ts'
import { createPlayhead } from './playhead.ts'
import type { CourseRange, Scene } from './scene.ts'
import './style.css'

export type ViewEvents = LoaderEvents &
  Pick<LossEvents, 'onPair'> & {
    readonly onTime: (time: Millis) => void
    readonly onOffset: OnOffset
    readonly onSelect: (range: CourseRange | undefined) => void
  }

export function createView(events: ViewEvents): (scene: Scene) => void {
  const loader = element('section', 'card loader')
  const losses = element('section', 'card losses')
  const riders = element('ul', 'legend')
  const chart = element('section', 'chart')
  const playhead = element('section', 'playhead')
  const left = element('div', 'left', loader, losses)
  const dock = element('footer', 'card dock', chart, playhead)
  const map = element('main', 'map')
  document.body.append(map, left, riders, dock)

  const { showOnMap, zoomTo, showEverything } = createMap(map, () => clearArea(map, left, riders, dock))
  const renderers = [
    createLoader(loader, events),
    createLosses(losses, {
      onPair: events.onPair,
      onSpot: (spot) => {
        events.onSelect(spot)
        zoomTo(spot.path)
      },
    }),
    createLegend(riders, events.onOffset),
    createChart(chart, {
      onMeasure: events.onSelect,
      onClear: () => {
        events.onSelect(undefined)
        showEverything()
      },
    }),
    createPlayhead(playhead, events.onTime),
  ]
  return (scene) => {
    dock.hidden = scene.riders.length === 0
    document.body.classList.toggle('empty', dock.hidden)
    for (const render of renderers) render(scene)
    showOnMap(scene)
  }
}

function clearArea(map: HTMLElement, left: HTMLElement, right: HTMLElement, dock: HTMLElement) {
  const frame = map.getBoundingClientRect()
  const isCovered = left.getBoundingClientRect().top < frame.bottom
  const margin = 40
  if (!isCovered) return { left: margin, right: margin, bottom: margin }
  return {
    left: left.getBoundingClientRect().right - frame.left + margin,
    right: frame.right - right.getBoundingClientRect().left + margin,
    bottom: frame.bottom - dock.getBoundingClientRect().top + margin,
  }
}

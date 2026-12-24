/** Turns a drag along the course on the map into a stretch of it. */
import { polyline, type LatLngTuple, type LayerGroup, type Map as LeafletMap, type Point } from 'leaflet'
import type { PickEvents } from './stretch.ts'

const GRAB_WIDTH = 44
const COST_OF_JUMPING_ALONG = 0.3

export function createMapPick(map: LeafletMap, { onPick, onPicked }: PickEvents) {
  let course: readonly LatLngTuple[] = []
  let drag: { readonly anchor: number; readonly here: number; readonly hasMoved: boolean } | undefined

  window.addEventListener('pointermove', (event) => {
    if (!drag) return
    const here = nearestPoint(onScreen(map, course), map.mouseEventToContainerPoint(event), drag.here)
    if (here === drag.here) return
    drag = { ...drag, here, hasMoved: true }
    if (here !== drag.anchor) onPick({ from: Math.min(drag.anchor, here), to: Math.max(drag.anchor, here) })
  })
  for (const ending of ['pointerup', 'pointercancel']) {
    window.addEventListener(ending, () => {
      const wasPicking = drag?.hasMoved === true
      drag = undefined
      if (wasPicking) onPicked()
    })
  }

  return (path: readonly LatLngTuple[], layer: LayerGroup) => {
    course = path
    const grab = polyline([...path], { weight: GRAB_WIDTH, opacity: 0, className: 'grab' }).addTo(layer).getElement()
    if (!(grab instanceof SVGElement)) return
    grab.dataset['grab'] = ''
    grab.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return
      const anchor = nearestPoint(onScreen(map, course), map.mouseEventToContainerPoint(event), undefined)
      drag = { anchor, here: anchor, hasMoved: false }
    })
    for (const press of ['pointerdown', 'mousedown']) {
      grab.addEventListener(press, (event) => {
        event.stopPropagation()
        event.preventDefault()
      })
    }
  }
}

function onScreen(map: LeafletMap, course: readonly LatLngTuple[]): Point[] {
  return course.map((place) => map.latLngToContainerPoint(place))
}

export function nearestPoint(course: readonly Point[], pointer: Point, previous: number | undefined): number {
  const step = course.slice(1).reduce((total, point, index) => total + point.distanceTo(course[index] ?? point), 0) / Math.max(1, course.length - 1)
  const costs = course.map((point, index) => {
    const jump = previous === undefined ? 0 : Math.abs(index - previous) * step * COST_OF_JUMPING_ALONG
    return point.distanceTo(pointer) + jump
  })
  return costs.reduce((best, cost, index) => (cost < (costs[best] ?? Infinity) ? index : best), 0)
}

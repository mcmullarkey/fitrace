/** Draws the street map, and over it only what the current view needs. */
import { divIcon, latLngBounds, layerGroup, map as leafletMap, marker, polyline, tileLayer } from 'leaflet'
import type { LatLngTuple, LayerGroup, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { unbrokenStretches, type Position } from '../core/position.ts'
import { formatDegrees, toDegrees, type LatE7, type LonE7 } from '../core/units.ts'
import { COURSE_COLOR, lossColor, SPOT_COLOR, UNKNOWN_COLOR } from './loss-color.ts'
import { colorOf, initialOf, shownSpots, type CourseStretch, type Scene, type SceneRider } from './scene.ts'

type Place = { readonly lat: LatE7; readonly lon: LonE7 }

const BADGE_SIZE = 32
const FRAME_MARGIN = 48

export type RideMap = {
  readonly showOnMap: (scene: Scene) => void
  readonly zoomTo: (path: readonly Place[]) => void
  readonly showEverything: () => void
}

export function createMap(container: HTMLElement): RideMap {
  const map = leafletMap(container, { zoomAnimation: false, zoomControl: false, zoomSnap: 0.25 }).setView([25, 0], 3)
  const streets = tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    className: 'streets',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  })
  const drawing = layerGroup().addTo(map)
  let everything: readonly Place[] = []
  let framed = ''

  const zoomTo = (path: readonly Place[]) => {
    if (path.length === 0) return
    const padding: [number, number] = [FRAME_MARGIN, FRAME_MARGIN]
    map.fitBounds(latLngBounds(path.map(toLatLng)), { padding, animate: false, maxZoom: 18 })
  }
  const showEverything = () => { zoomTo(everything) }

  const showOnMap = (scene: Scene) => {
    const { riders, showTiles, view } = scene
    const frame = `${view} ${String(riders.length)}`
    if (frame !== framed) {
      framed = frame
      everything = riders.flatMap(({ track }) => track)
      map.invalidateSize({ animate: false })
      showEverything()
    }
    if (showTiles && riders.length > 0) streets.addTo(map)
    else streets.remove()
    drawing.clearLayers()
    drawView(scene, drawing)
  }

  return { showOnMap, zoomTo, showEverything }
}

function drawView(scene: Scene, layer: LayerGroup): void {
  const result = scene.comparison?.result
  switch (scene.view) {
    case 'Losses':
      drawCourse(result?.stretches ?? [], () => COURSE_COLOR, layer)
      drawSpots(shownSpots(scene), scene.selection, layer)
      break
    case 'Replay':
      drawRiders(scene.riders, layer)
      break
    case 'Laps': {
      const largest = Math.max(1_000, ...(result?.stretches ?? []).map(({ lost }) => Math.abs(lost)))
      drawOutline(scene.selection, layer)
      drawCourse(result?.stretches ?? [], ({ lost }) => lossColor(lost / largest), layer)
      drawLabel(result?.stretches[0]?.path[0], 'start-line', 'Start', [56, 28], layer)
    }
  }
}

function drawCourse(
  stretches: readonly CourseStretch[],
  colorFor: (stretch: CourseStretch) => string,
  layer: LayerGroup,
): void {
  for (const stretch of stretches) {
    const known = { color: colorFor(stretch), weight: 6, opacity: 1 }
    const style = stretch.isKnown ? known : { ...known, color: UNKNOWN_COLOR, dashArray: '2 10' }
    polyline(stretch.path.map(toLatLng), style).addTo(layer)
  }
}

function drawSpots(spots: readonly CourseStretch[], selection: CourseStretch | undefined, layer: LayerGroup): void {
  drawOutline(selection, layer)
  for (const { path } of spots) {
    polyline(path.map(toLatLng), { color: SPOT_COLOR, weight: 10, opacity: 1 }).addTo(layer)
  }
  spots.forEach(({ path }, index) => {
    const middle = path[Math.floor(path.length / 2)]
    const drawn = drawLabel(middle, 'spot-marker', String(index + 1), [BADGE_SIZE, BADGE_SIZE], layer)
    if (drawn) drawn.dataset['spotMarker'] = ''
  })
}

function drawOutline(selection: CourseStretch | undefined, layer: LayerGroup): void {
  if (selection) polyline(selection.path.map(toLatLng), { color: '#15191e', weight: 18, opacity: 1 }).addTo(layer)
}

function drawLabel(
  place: Place | undefined,
  className: string,
  text: string,
  [width, height]: readonly [number, number],
  layer: LayerGroup,
): HTMLElement | undefined {
  if (!place) return undefined
  const icon = divIcon({ className, html: text, iconSize: [width, height], iconAnchor: [width / 2, height + 12] })
  return marker(toLatLng(place), { icon, interactive: false, keyboard: false }).addTo(layer).getElement()
}

function drawRiders(riders: readonly SceneRider[], layer: LayerGroup): void {
  riders.forEach((rider, index) => {
    polyline(pathOf(rider), { color: colorOf(index), weight: 3, opacity: 0.35 }).addTo(layer)
  })
  riders.forEach((rider, index) => {
    const place = dotPlace(rider.position)
    if (place) describeDot(dotMarker(place).addTo(layer), rider, place, colorOf(index))
  })
}

function dotPlace(position: Position): Place | undefined {
  switch (position.status) {
    case 'Live':
    case 'Finished':
      return position
    case 'NotStarted':
    case 'Gap':
      return undefined
  }
}

function dotMarker(place: Place): Marker {
  const icon = divIcon({ className: 'dot', iconSize: [BADGE_SIZE, BADGE_SIZE] })
  return marker(toLatLng(place), { icon, interactive: false, keyboard: false })
}

function describeDot(dot: Marker, { name, position }: SceneRider, place: Place, color: string): void {
  const element = dot.getElement()
  if (!element) return
  element.dataset['dot'] = position.status
  element.style.backgroundColor = color
  element.textContent = initialOf(name)
  element.role = 'img'
  element.ariaLabel = `${name}: ${position.status} at ${formatDegrees(place.lat)}, ${formatDegrees(place.lon)}`
}

function pathOf({ track }: SceneRider): LatLngTuple[][] {
  return unbrokenStretches(track).map((stretch) => stretch.map(toLatLng))
}

function toLatLng({ lat, lon }: Place): LatLngTuple {
  return [toDegrees(lat), toDegrees(lon)]
}

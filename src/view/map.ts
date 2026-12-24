/** Draws the street map, and over it only what the current view needs. */
import { divIcon, latLngBounds, layerGroup, map as leafletMap, marker, polyline, tileLayer } from 'leaflet'
import type { LatLngTuple, LayerGroup, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Position } from '../core/position.ts'
import { formatDegrees, toDegrees } from '../core/units.ts'
import { COURSE_COLOR, heatColor, heatOf, lossColor, UNKNOWN_COLOR } from './loss-color.ts'
import { createMapHelp } from './map-help.ts'
import { createMapPick } from './map-pick.ts'
import { colorOf, initialOf, shownSpots, type CourseStretch, type HotSpot, type Place, type Scene, type SceneRider } from './scene.ts'
import type { PickEvents } from './stretch.ts'

const BADGE_SIZE = 32
const FRAME_MARGIN = 48
const FRAME_MARGIN_SHARE = 0.07
const CLOSEST_ZOOM = 21
const CLOSEST_TILES = 19
const ZOOM_PER_DOUBLE_CLICK = 2
const UNKNOWN_LINE = { color: UNKNOWN_COLOR, weight: 6, opacity: 1, dashArray: '2 10' }

export type RideMap = {
  readonly showOnMap: (scene: Scene) => void
  readonly zoomTo: (path: readonly Place[]) => void
}

export type MapEvents = PickEvents & { readonly onWholeCourse: () => void }

export function createMap(container: HTMLElement, events: MapEvents): RideMap {
  const map = leafletMap(container, {
    zoomAnimation: false,
    zoomControl: false,
    zoomSnap: 0.25,
    zoomDelta: ZOOM_PER_DOUBLE_CLICK,
    maxZoom: CLOSEST_ZOOM,
  }).setView([25, 0], 3)
  const streets = tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: CLOSEST_ZOOM,
    maxNativeZoom: CLOSEST_TILES,
    className: 'streets',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  })
  const drawing = layerGroup().addTo(map)
  let everything: readonly Place[] = []
  let framed = ''
  let hasSelection = false

  const zoomTo = (path: readonly Place[]) => {
    if (path.length === 0) return
    const margin = Math.min(FRAME_MARGIN, Math.min(container.clientWidth, container.clientHeight) * FRAME_MARGIN_SHARE)
    const padding: [number, number] = [margin, margin]
    map.fitBounds(latLngBounds(path.map(toLatLng)), { padding, animate: false, maxZoom: CLOSEST_ZOOM })
  }
  let isFramed = false
  const showEverything = () => {
    zoomTo(everything)
    isFramed = true
  }
  map.on('dragstart zoomstart', () => { isFramed = false })
  map.on('resize', () => { if (isFramed) showEverything() })
  const showHelp = createMapHelp(container, () => {
    events.onWholeCourse()
    showEverything()
  })
  const updateHelp = () => {
    const isWhole = everything.length === 0 || map.getBounds().contains(latLngBounds(everything.map(toLatLng)))
    showHelp(isWhole && !hasSelection, map.getZoom() >= CLOSEST_ZOOM)
  }
  map.on('moveend', updateHelp)
  const showCourseToPick = createMapPick(map, events)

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
    if (view === 'Stretch') showCourseToPick((scene.comparison?.result?.course ?? []).map(toLatLng), drawing)
    hasSelection = scene.selection !== undefined
    updateHelp()
  }

  return { showOnMap, zoomTo }
}

function drawView(scene: Scene, layer: LayerGroup): void {
  const result = scene.comparison?.result
  switch (scene.view) {
    case 'Losses':
      drawCourse(result?.stretches ?? [], () => COURSE_COLOR, layer)
      drawSpots(shownSpots(scene), scene.selection, layer)
      break
    case 'Replay':
      drawRiders(scene, layer)
      break
    case 'Stretch':
    case 'Laps': {
      const largest = Math.max(1_000, ...(result?.stretches ?? []).map(({ lost }) => Math.abs(lost)))
      drawCourse(result?.stretches ?? [], ({ lost }) => lossColor(lost / largest), layer)
      if (scene.selection) drawStretch(scene.selection, true, layer)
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
    const style = stretch.isKnown ? known : UNKNOWN_LINE
    polyline(stretch.path.map(toLatLng), style).addTo(layer)
  }
}

function drawSpots(spots: readonly HotSpot[], selection: HotSpot | undefined, layer: LayerGroup): void {
  for (const spot of spots) drawStretch(spot, spot.from === selection?.from, layer)
  spots.forEach(({ path }, index) => {
    const middle = path[Math.floor(path.length / 2)]
    const drawn = drawLabel(middle, 'spot-marker', String(index + 1), [BADGE_SIZE, BADGE_SIZE], layer)
    if (drawn) drawn.dataset['spotMarker'] = ''
  })
}

function drawStretch({ path, parts, lost }: HotSpot, isOutlined: boolean, layer: LayerGroup): void {
  const draw = (places: readonly Place[], color: string, weight: number, className: string) => {
    polyline(places.map(toLatLng), { color, weight, opacity: 1, className }).addTo(layer)
  }
  if (isOutlined) {
    draw(path, '#15191e', 28, 'outline')
    draw(path, '#ffffff', 23, 'outline')
  }
  if (parts.length === 0) polyline(path.map(toLatLng), UNKNOWN_LINE).addTo(layer)
  for (const part of [...parts].sort((a, b) => a.intensity - b.intensity)) {
    draw(part.path, heatColor(part.intensity, lost < 0), 6 + 11 * heatOf(part.intensity), 'part')
  }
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

function drawRiders({ riders, drawsAsRidden }: Scene, layer: LayerGroup): void {
  const style = drawsAsRidden ? { weight: 6, opacity: 0.9 } : { weight: 3, opacity: 0.35 }
  riders.forEach((rider, index) => {
    polyline(rider.lines.map((line) => line.map(toLatLng)), { color: colorOf(index), ...style }).addTo(layer)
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

function toLatLng({ lat, lon }: Place): LatLngTuple {
  return [toDegrees(lat), toDegrees(lon)]
}

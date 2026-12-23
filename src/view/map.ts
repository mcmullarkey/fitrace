/** Draws street tiles, ride paths and rider dots with Leaflet. */
import { divIcon, latLngBounds, layerGroup, map as leafletMap, marker, polyline, tileLayer } from 'leaflet'
import type { LatLngTuple, LayerGroup, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { unbrokenStretches, type Position } from '../core/position.ts'
import { formatDegrees, toDegrees, type LatE7, type LonE7 } from '../core/units.ts'
import { lossColor, UNKNOWN_COLOR } from './loss-color.ts'
import { colorOf, initialOf, type CourseStretch, type Scene, type SceneRider } from './scene.ts'

type Place = { readonly lat: LatE7; readonly lon: LonE7 }

const DOT_SIZE = 26
const START_ICON = divIcon({ className: 'start-line', html: 'Start', iconSize: [44, 20], iconAnchor: [22, 34] })

export type RideMap = {
  readonly showOnMap: (scene: Scene) => void
  readonly zoomTo: (path: readonly Place[]) => void
  readonly showEverything: () => void
}

type ClearArea = { readonly left: number; readonly right: number; readonly bottom: number }

export function createMap(container: HTMLElement, clearArea: () => ClearArea): RideMap {
  const map = leafletMap(container, { zoomAnimation: false, zoomControl: false, zoomSnap: 0.25 }).setView([25, 0], 3)
  const streets = tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    className: 'streets',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  })
  const rides = layerGroup().addTo(map)
  let everything: readonly Place[] = []
  let ridersInFrame = 0

  const frame = (path: readonly Place[], maxZoom: number) => {
    const { left, right, bottom } = clearArea()
    map.fitBounds(latLngBounds(path.map(toLatLng)), {
      paddingTopLeft: [left, 40],
      paddingBottomRight: [right, bottom],
      animate: false,
      maxZoom,
    })
  }

  const zoomTo = (path: readonly Place[]) => {
    frame(path, 18)
  }

  const showEverything = () => {
    if (everything.length > 0) frame(everything, 19)
  }

  const showOnMap = ({ riders, showTiles, comparison, selection }: Scene) => {
    if (riders.length !== ridersInFrame) {
      ridersInFrame = riders.length
      everything = riders.flatMap(({ track }) => track)
      showEverything()
    }
    if (showTiles && riders.length > 0) streets.addTo(map)
    else streets.remove()

    rides.clearLayers()
    const stretches = comparison?.result?.stretches ?? []
    const opacity = stretches.length > 0 ? 0.15 : 0.6
    riders.forEach((rider, index) => {
      polyline(pathOf(rider), { color: colorOf(index), weight: 3, opacity }).addTo(rides)
    })
    if (selection) polyline(selection.path.map(toLatLng), { color: '#15191e', weight: 15 }).addTo(rides)
    drawStretches(stretches, rides)
    const startLine = stretches[0]?.path[0]
    if (startLine) marker(toLatLng(startLine), { icon: START_ICON, interactive: false, keyboard: false }).addTo(rides)
    riders.forEach((rider, index) => {
      const place = dotPlace(rider.position)
      if (place) describeDot(dotMarker(place).addTo(rides), rider, place, colorOf(index))
    })
  }

  return { showOnMap, zoomTo, showEverything }
}

function drawStretches(stretches: readonly CourseStretch[], layer: LayerGroup): void {
  const largest = Math.max(1_000, ...stretches.map(({ lost }) => Math.abs(lost)))
  for (const { path, lost, isKnown } of stretches) {
    const color = isKnown ? lossColor(lost / largest) : UNKNOWN_COLOR
    const style = { color, weight: 7, opacity: 1, ...(isKnown ? {} : { dashArray: '2 10' }) }
    polyline(path.map(toLatLng), style).addTo(layer)
  }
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
  const icon = divIcon({ className: 'dot', iconSize: [DOT_SIZE, DOT_SIZE] })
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

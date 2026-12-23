/** Draws street tiles, ride paths and rider dots with Leaflet. */
import { divIcon, latLngBounds, layerGroup, map as leafletMap, marker, polyline, tileLayer } from 'leaflet'
import type { LatLngTuple, LayerGroup, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { unbrokenStretches, type Position } from '../core/position.ts'
import { formatDegrees, toDegrees, type LatE7, type LonE7 } from '../core/units.ts'
import { lossColor, UNKNOWN_COLOR } from './loss-color.ts'
import { colorOf, type CourseStretch, type Scene, type SceneRider } from './scene.ts'

type Place = { readonly lat: LatE7; readonly lon: LonE7 }

const DOT_SIZE = 18

export type RideMap = {
  readonly showOnMap: (scene: Scene) => void
  readonly zoomTo: (path: readonly Place[]) => void
}

export function createMap(container: HTMLElement): RideMap {
  const map = leafletMap(container, { zoomAnimation: false }).setView([0, 0], 2)
  const streets = tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    className: 'streets',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  })
  const rides = layerGroup().addTo(map)
  let ridersInFrame = 0

  const zoomTo = (path: readonly Place[]) => {
    map.fitBounds(latLngBounds(path.map(toLatLng)), { padding: [80, 80], maxZoom: 18 })
  }

  const showOnMap = ({ riders, showTiles, comparison }: Scene) => {
    if (riders.length !== ridersInFrame) {
      ridersInFrame = riders.length
      map.fitBounds(latLngBounds(riders.flatMap(({ track }) => track.map(toLatLng))), { padding: [40, 40], animate: false })
    }
    if (showTiles && riders.length > 0) streets.addTo(map)
    else streets.remove()

    rides.clearLayers()
    const stretches = comparison?.result?.stretches ?? []
    const opacity = stretches.length > 0 ? 0.15 : 0.6
    riders.forEach((rider, index) => {
      polyline(pathOf(rider), { color: colorOf(index), weight: 3, opacity }).addTo(rides)
    })
    drawStretches(stretches, rides)
    riders.forEach((rider, index) => {
      const place = dotPlace(rider.position)
      if (place) describeDot(dotMarker(place).addTo(rides), rider, place, colorOf(index))
    })
  }

  return { showOnMap, zoomTo }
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
  element.role = 'img'
  element.ariaLabel = `${name}: ${position.status} at ${formatDegrees(place.lat)}, ${formatDegrees(place.lon)}`
}

function pathOf({ track }: SceneRider): LatLngTuple[][] {
  return unbrokenStretches(track).map((stretch) => stretch.map(toLatLng))
}

function toLatLng({ lat, lon }: Place): LatLngTuple {
  return [toDegrees(lat), toDegrees(lon)]
}

/** Draws street tiles, ride paths and rider dots with Leaflet. */
import { divIcon, latLngBounds, layerGroup, map as leafletMap, marker, polyline, tileLayer } from 'leaflet'
import type { LatLngTuple, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { unbrokenStretches, type Position } from '../core/position.ts'
import { formatDegrees, toDegrees, type LatE7, type LonE7 } from '../core/units.ts'
import { colorOf, type Scene, type SceneRider } from './scene.ts'

type Place = { readonly lat: LatE7; readonly lon: LonE7 }

const DOT_SIZE = 18

export function createMap(container: HTMLElement): (scene: Scene) => void {
  const map = leafletMap(container, { zoomAnimation: false }).setView([0, 0], 2)
  const streets = tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    className: 'streets',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  })
  const rides = layerGroup().addTo(map)
  let ridersInFrame = 0

  return ({ riders, showTiles }) => {
    if (riders.length !== ridersInFrame) {
      ridersInFrame = riders.length
      map.fitBounds(latLngBounds(riders.flatMap(({ track }) => track.map(toLatLng))), { padding: [40, 40], animate: false })
    }
    if (showTiles && riders.length > 0) streets.addTo(map)
    else streets.remove()

    rides.clearLayers()
    riders.forEach((rider, index) => {
      polyline(pathOf(rider), { color: colorOf(index), weight: 3, opacity: 0.6 }).addTo(rides)
    })
    riders.forEach((rider, index) => {
      const place = dotPlace(rider.position)
      if (place) describeDot(dotMarker(place).addTo(rides), rider, place, colorOf(index))
    })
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

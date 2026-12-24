/** Lays out the page and redraws all of it from one scene. Each view shows one thing. */
import type { Millis } from '../core/units.ts'
import { createChart } from './chart.ts'
import { element } from './dom.ts'
import { acceptDrops, createIntro, createPicker, type OnFiles } from './intro.ts'
import { createLaps } from './laps.ts'
import { createLosses, type LossEvents } from './losses.ts'
import { createMap } from './map.ts'
import { createMessages } from './messages.ts'
import { createSlider, createStandings } from './replay.ts'
import type { CourseRange, Pair, Scene, ViewName } from './scene.ts'
import { createSettings, type SettingsEvents } from './settings.ts'
import { createStretch } from './stretch.ts'
import { createTopBar } from './top-bar.ts'
import './style.css'

export type ViewEvents = SettingsEvents &
  Pick<LossEvents, 'onMoreSpots'> & {
    readonly onFiles: OnFiles
    readonly onPair: (pair: Pair) => void
    readonly onView: (view: ViewName) => void
    readonly onTime: (time: Millis) => void
    readonly onSelect: (range: CourseRange | undefined) => void
  }

export function createView(events: ViewEvents): (scene: Scene) => void {
  const [bar, map, dialog] = [element('header', 'bar'), element('main', 'map'), element('dialog', '')]
  const [intro, losses, standings] = [section('intro'), section('losses'), section('replay')]
  const [stretch, laps] = [section('stretch'), section('laps')]
  const [chart, slider] = [section('chart'), section('scrubber')]
  const messages = section('messages')
  const { input, pick } = createPicker(events.onFiles)
  const panel = element('aside', 'panel', intro, losses, standings, stretch, laps, messages)
  const dock = element('footer', 'dock', chart, slider)
  document.body.append(input, bar, panel, map, dock, dialog)
  acceptDrops(events.onFiles)

  let latest: Scene | undefined
  const picking = {
    onPick: events.onSelect,
    onPicked: () => { zoomTo(latest?.selection?.path ?? []) },
  }
  const { showOnMap, zoomTo } = createMap(map, { ...picking, onWholeCourse: () => { events.onSelect(undefined) } })
  const renderers = [
    createTopBar(bar, { onView: events.onView, onAddRides: pick, onSettings: () => { dialog.showModal() } }),
    createIntro(intro, pick, events.onShowTiles),
    createLosses(losses, {
      onMoreSpots: events.onMoreSpots,
      onSpot: (spot) => {
        events.onSelect(spot)
        zoomTo(spot.path)
      },
    }),
    createStandings(standings),
    createStretch(stretch, picking),
    createLaps(laps, events.onPair),
    createMessages(messages),
    createChart(chart, picking),
    createSlider(slider, events.onTime),
    createSettings(dialog, events),
  ]
  return (scene) => {
    latest = scene
    for (const render of renderers) render(scene)
    dock.hidden = chart.hidden && slider.hidden
    document.body.classList.toggle('empty', scene.riders.length === 0)
    showOnMap(scene)
  }
}

function section(className: string): HTMLElement {
  return element('section', className)
}

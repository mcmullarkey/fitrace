/** Lays out the page and redraws all of it from one scene. Each view shows one thing. */
import type { Millis } from '../core/units.ts'
import { createChart } from './chart.ts'
import { element } from './dom.ts'
import { acceptDrops, createIntro, createPicker, type OnFiles } from './intro.ts'
import { createLaps, type LapsEvents } from './laps.ts'
import { createLosses, type LossEvents } from './losses.ts'
import { createMap } from './map.ts'
import { createMessages } from './messages.ts'
import { createSlider, createStandings } from './replay.ts'
import type { CourseRange, Scene, ViewName } from './scene.ts'
import { createSettings, type SettingsEvents } from './settings.ts'
import { createTopBar } from './top-bar.ts'
import './style.css'

export type ViewEvents = SettingsEvents &
  Pick<LapsEvents, 'onPair'> &
  Pick<LossEvents, 'onMoreSpots'> & {
    readonly onFiles: OnFiles
    readonly onView: (view: ViewName) => void
    readonly onTime: (time: Millis) => void
    readonly onSelect: (range: CourseRange | undefined) => void
  }

export function createView(events: ViewEvents): (scene: Scene) => void {
  const [bar, map, dialog] = [element('header', 'bar'), element('main', 'map'), element('dialog', '')]
  const [intro, losses, standings, laps] = [section('intro'), section('losses'), section('replay'), section('laps')]
  const [chart, slider] = [section('chart'), section('scrubber')]
  const messages = section('messages')
  const { input, pick } = createPicker(events.onFiles)
  const panel = element('aside', 'panel', intro, losses, standings, laps, messages)
  const dock = element('footer', 'dock', chart, slider)
  document.body.append(input, bar, panel, map, dock, dialog)
  acceptDrops(events.onFiles)

  const { showOnMap, zoomTo, showEverything } = createMap(map)
  const backToWholeCourse = () => {
    events.onSelect(undefined)
    showEverything()
  }
  const renderers = [
    createTopBar(bar, { onView: events.onView, onAddRides: pick, onSettings: () => { dialog.showModal() } }),
    createIntro(intro, pick, events.onShowTiles),
    createLosses(losses, {
      onMoreSpots: events.onMoreSpots,
      onWholeCourse: backToWholeCourse,
      onSpot: (spot) => {
        events.onSelect(spot)
        zoomTo(spot.path)
      },
    }),
    createStandings(standings),
    createLaps(laps, { onPair: events.onPair, onMeasure: events.onSelect, onClear: backToWholeCourse }),
    createMessages(messages),
    createChart(chart, events.onSelect),
    createSlider(slider, events.onTime),
    createSettings(dialog, events),
  ]
  return (scene) => {
    for (const render of renderers) render(scene)
    dock.hidden = chart.hidden && slider.hidden
    document.body.classList.toggle('empty', scene.riders.length === 0)
    showOnMap(scene)
  }
}

function section(className: string): HTMLElement {
  return element('section', className)
}

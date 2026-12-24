/** The replay view: race clock, each rider's gap, and the time slider. */
import type { Position } from '../core/position.ts'
import { formatUtc } from '../core/time.ts'
import { SLIDER_STEP_MS } from '../core/timeline.ts'
import { millis, type Millis } from '../core/units.ts'
import { clockTime, element, signedDuration } from './dom.ts'
import { colorOf, initialOf, type LiveGap, type Playhead, type Scene } from './scene.ts'

const STATUS_WORDS: Record<Position['status'], string> = {
  NotStarted: 'Not started',
  Live: 'Live',
  Gap: 'No data',
  Finished: 'Finished',
}

export function createStandings(container: HTMLElement) {
  const clock = element('p', 'clock')
  clock.dataset['clock'] = ''
  const utc = element('output', 'note')
  utc.dataset['time'] = ''
  const riders = element('ul', 'standings')
  const note = element('p', 'note', 'A gap is how long ago the leader was at the same place.')
  container.append(clock, utc, riders, note)
  return (scene: Scene) => {
    container.hidden = scene.view !== 'Replay' || !scene.playhead
    if (!scene.playhead) return
    clock.textContent = elapsed(scene.playhead)
    utc.textContent = formatUtc(scene.playhead.time)
    note.hidden = scene.riders.every(({ gap }) => gap === undefined)
    riders.replaceChildren(
      ...scene.riders.map(({ name, position, gap }, index) => {
        const badge = element('span', 'badge', initialOf(name))
        badge.style.backgroundColor = colorOf(index)
        const status = element('span', 'note', STATUS_WORDS[position.status])
        const title = element('span', 'rider', element('span', 'name', name), element('span', 'separator', ' · '), status)
        title.dataset['rider'] = ''
        const behind = element('strong', '', gapText(gap))
        behind.dataset['gap'] = ''
        return element('li', '', badge, title, behind)
      }),
    )
  }
}

export function createSlider(container: HTMLElement, onTime: (time: Millis) => void) {
  const slider = element('input', '')
  slider.type = 'range'
  slider.step = String(SLIDER_STEP_MS)
  slider.ariaLabel = 'Race time'
  slider.addEventListener('input', () => { onTime(millis(slider.valueAsNumber)) })
  const keys = [element('kbd', '', '←'), ' or ', element('kbd', '', '→')]
  const hint = element('p', 'note key-hint', 'Click the slider dot, then press ', ...keys, ' to move 1 second.')
  hint.id = 'slider-hint'
  slider.setAttribute('aria-describedby', hint.id)
  container.append(slider, hint)
  return ({ view, playhead }: Scene) => {
    container.hidden = view !== 'Replay' || !playhead
    if (!playhead) return
    const { start, end } = playhead.timeline
    slider.min = String(start)
    slider.max = String(end)
    slider.value = String(playhead.time)
    slider.style.setProperty('--played', String((playhead.time - start) / Math.max(1, end - start)))
    slider.ariaValueText = `${elapsed(playhead)} into the race`
  }
}

function elapsed({ timeline, time }: Playhead): string {
  return clockTime(time - timeline.start)
}

function gapText(gap: LiveGap | undefined): string {
  if (!gap) return ''
  return gap.kind === 'Leader' ? 'Leader' : signedDuration(gap.by)
}

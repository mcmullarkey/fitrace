/** The race clock and the time slider. */
import { formatUtc } from '../core/time.ts'
import { SLIDER_STEP_MS } from '../core/timeline.ts'
import { millis, type Millis } from '../core/units.ts'
import { clockTime, element } from './dom.ts'
import type { Scene } from './scene.ts'

export function createPlayhead(card: HTMLElement, onTime: (time: Millis) => void) {
  const clock = element('span', 'clock')
  clock.dataset['clock'] = ''
  const utc = element('output', 'utc')
  utc.dataset['time'] = ''
  const slider = element('input', '')
  slider.type = 'range'
  slider.step = String(SLIDER_STEP_MS)
  slider.ariaLabel = 'Race time'
  slider.addEventListener('input', () => { onTime(millis(slider.valueAsNumber)) })
  const hint = element(
    'p',
    'note',
    'Click the slider dot, then press ',
    element('kbd', '', '←'),
    ' or ',
    element('kbd', '', '→'),
    ' to move 1 second.',
  )
  hint.id = 'slider-hint'
  slider.setAttribute('aria-describedby', hint.id)
  card.append(element('div', 'readout', clock, utc), element('div', 'scrubber', slider, hint))

  return ({ playhead }: Scene) => {
    if (!playhead) return
    const { timeline, time } = playhead
    slider.min = String(timeline.start)
    slider.max = String(timeline.end)
    slider.value = String(time)
    slider.style.setProperty('--played', String((time - timeline.start) / Math.max(1, timeline.end - timeline.start)))
    clock.textContent = clockTime(time - timeline.start)
    utc.textContent = formatUtc(time)
    slider.ariaValueText = `${clock.textContent} into the race`
  }
}

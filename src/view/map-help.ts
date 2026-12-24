/** A strip over the map that says how to zoom in, and offers the way back out. */
import { DomEvent } from 'leaflet'
import { button, element } from './dom.ts'

export function createMapHelp(container: HTMLElement, onWholeCourse: () => void) {
  const whole = button('secondary', onWholeCourse, 'Show whole course')
  whole.dataset['wholeCourse'] = ''
  const hint = element('span', '', element('strong', '', 'Double-click'), ' the map to zoom in close')
  hint.dataset['zoomHint'] = ''
  const help = element('div', 'map-help', hint, whole)
  DomEvent.disableClickPropagation(help)
  container.append(help)
  return (isWholeCourseShown: boolean, isClosest: boolean) => {
    whole.hidden = isWholeCourseShown
    hint.hidden = isClosest
    help.hidden = isWholeCourseShown && isClosest
  }
}

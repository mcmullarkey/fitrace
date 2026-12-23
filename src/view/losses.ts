/** Who lost time to whom, and the places that cost the most. */
import type { Millis } from '../core/units.ts'
import type { ComparisonScene, CourseStretch, Pair } from './scene.ts'

export type LossEvents = {
  readonly onPair: (pair: Pair) => void
  readonly onSpot: (spot: CourseStretch) => void
}

export function createLosses(container: HTMLElement, { onPair, onSpot }: LossEvents) {
  const heading = document.createElement('h2')
  heading.textContent = 'Where the time went'
  const mine = document.createElement('select')
  mine.ariaLabel = 'Rider or lap'
  const theirs = document.createElement('select')
  theirs.ariaLabel = 'Compared with'
  for (const select of [mine, theirs]) {
    select.addEventListener('change', () => {
      onPair({ mine: mine.value, theirs: theirs.value })
    })
  }
  const pickers = document.createElement('div')
  pickers.className = 'pickers'
  pickers.append(mine, 'compared with', theirs)
  const result = document.createElement('div')
  const unmatched = document.createElement('p')
  container.append(heading, pickers, result, unmatched)

  container.hidden = true
  let drawn: ComparisonScene | undefined
  return (scene: ComparisonScene | undefined) => {
    if (scene === drawn) return
    drawn = scene
    container.hidden = !scene || (!scene.result && scene.unmatched.length === 0)
    pickers.hidden = !scene?.result
    unmatched.textContent = (scene?.unmatched ?? [])
      .map((name) => `${name} can't be compared: it has no full lap of the same course.`)
      .join(' ')
    result.replaceChildren(...(scene?.result ? resultOf(scene.result, onSpot) : []))
    if (!scene?.result) return
    for (const select of [mine, theirs]) {
      select.replaceChildren(...scene.choices.map(({ id, label }) => new Option(label, id)))
    }
    mine.value = scene.result.pair.mine
    theirs.value = scene.result.pair.theirs
  }
}

function resultOf(
  { mine, theirs, isPerLap, lost, spots }: NonNullable<ComparisonScene['result']>,
  onSpot: LossEvents['onSpot'],
): HTMLElement[] {
  const headline = document.createElement('p')
  headline.dataset['headline'] = ''
  const [verb, preposition] = lost < 0 ? ['gained', 'on'] : ['lost', 'to']
  headline.textContent = `${mine} ${verb} ${inSeconds(lost)}${isPerLap ? ' per lap' : ''} ${preposition} ${theirs}`
  const list = document.createElement('ol')
  list.append(...spots.map((spot) => spotItem(spot, onSpot)))
  const note = document.createElement('p')
  note.textContent =
    spots.length > 0
      ? 'Distances are from the start line. Click a spot to zoom in.'
      : 'No 100 m stretch cost more than 1 second.'
  return [headline, list, note]
}

function spotItem(spot: CourseStretch, onSpot: LossEvents['onSpot']): HTMLLIElement {
  const range = `${String(spot.fromMeters)}–${String(spot.toMeters)} m`
  const button = document.createElement('button')
  button.type = 'button'
  button.dataset['spot'] = range
  button.dataset['lostMs'] = String(spot.lost)
  const time = document.createElement('strong')
  time.textContent = `+${inSeconds(spot.lost)}`
  button.append(range, time)
  button.addEventListener('click', () => {
    onSpot(spot)
  })
  const item = document.createElement('li')
  item.append(button)
  return item
}

function inSeconds(time: Millis): string {
  return `${(Math.abs(time) / 1000).toFixed(1)} s`
}

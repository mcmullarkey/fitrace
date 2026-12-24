/** The first view: how much time went, and the few places that cost the most. */
import { millis } from '../core/units.ts'
import { breakdownOf, rateOf } from './breakdown.ts'
import { button, duration, element } from './dom.ts'
import { headlineOf } from './headline.ts'
import { shownSpots, type ComparisonResult, type HotSpot, type Scene } from './scene.ts'

export type LossEvents = {
  readonly onSpot: (spot: HotSpot) => void
  readonly onMoreSpots: (showAll: boolean) => void
}

export function createLosses(container: HTMLElement, { onSpot, onMoreSpots }: LossEvents) {
  const answer = element('div', '')
  const list = element('ol', 'spots')
  let isShowingAll = false
  const more = button('secondary', () => { onMoreSpots(!isShowingAll) })
  const legend = element('p', 'note', 'On the map, thicker and darker means more time lost per meter.')
  container.append(answer, list, more, legend)

  let drawn: ComparisonResult | undefined
  let drawnAll: boolean | undefined
  return (scene: Scene) => {
    const result = scene.comparison?.result
    container.hidden = scene.view !== 'Losses' || !result
    if (!result) return
    const spots = shownSpots(scene)
    if (result !== drawn || scene.showAllSpots !== drawnAll) {
      drawn = result
      drawnAll = scene.showAllSpots
      answer.replaceChildren(headlineOf(result), ...unknownNote(result), element('h2', '', titleFor(spots, result)))
      list.replaceChildren(...spots.map((spot, index) => element('li', '', spotButton(spot, index + 1, onSpot))))
    }
    isShowingAll = scene.showAllSpots
    more.textContent = isShowingAll ? 'Show fewer spots' : 'Show more spots'
    more.hidden = result.spots.length <= spots.length && !isShowingAll
    legend.hidden = spots.length === 0
    list.querySelector('.breakdown')?.remove()
    for (const each of list.querySelectorAll('button')) {
      const selected = Number(each.dataset['from']) === scene.selection?.from ? scene.selection : undefined
      each.ariaPressed = String(selected !== undefined)
      if (selected) each.after(breakdownOf(selected))
    }
  }
}

function unknownNote({ lostInUnknown }: ComparisonResult): HTMLElement[] {
  if (Math.abs(lostInUnknown) < 1_000) return []
  const amount = `${duration(lostInUnknown)} was ${lostInUnknown < 0 ? 'gained' : 'lost'}`
  const note = element('p', 'note', `${amount} where a ride left the course or was not recorded. That part is dashed on the map.`)
  note.dataset['unknown'] = ''
  return [note]
}

function titleFor(spots: readonly HotSpot[], { stretches }: ComparisonResult): string {
  if (spots.length === 0) {
    const compared = stretches.every(({ isKnown }) => isKnown) ? '' : ' that can be compared'
    return `No 100 m stretch${compared} cost more than 1 second.`
  }
  const cost = duration(millis(spots.reduce((total, { lost }) => total + lost, 0)))
  return spots.length === 1
    ? `One spot cost ${cost}. Click it to look closer.`
    : `These ${String(spots.length)} spots cost ${cost}. Click one to look closer.`
}

function spotButton(spot: HotSpot, rank: number, onSpot: LossEvents['onSpot']): HTMLButtonElement {
  const created = button(
    'spot',
    () => { onSpot(spot) },
    element('span', 'rank', String(rank)),
    element(
      'span',
      '',
      `${String(spot.fromMeters)} m from start`,
      element('span', 'note', [`${String(spot.toMeters - spot.fromMeters)} m long`, ...rateOf(spot)].join(' · ')),
    ),
    element('strong', '', duration(spot.lost)),
  )
  created.dataset['spot'] = `${String(spot.fromMeters)}–${String(spot.toMeters)} m`
  created.dataset['lostMs'] = String(spot.lost)
  created.dataset['from'] = String(spot.from)
  return created
}

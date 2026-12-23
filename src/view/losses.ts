/** Who lost time to whom, and the places that cost the most. */
import { button, duration, element } from './dom.ts'
import type { ComparisonScene, CourseStretch, Pair, Scene } from './scene.ts'

export type LossEvents = {
  readonly onPair: (pair: Pair) => void
  readonly onSpot: (spot: CourseStretch) => void
}

type Result = NonNullable<ComparisonScene['result']>

export function createLosses(card: HTMLElement, { onPair, onSpot }: LossEvents) {
  const mine = element('select', '')
  mine.ariaLabel = 'Rider or lap'
  const theirs = element('select', '')
  theirs.ariaLabel = 'Compared with'
  for (const select of [mine, theirs]) {
    select.addEventListener('change', () => { onPair({ mine: mine.value, theirs: theirs.value }) })
  }
  const pickers = element('div', 'pickers', mine, element('span', '', 'vs'), theirs)
  const result = element('div', 'result')
  const unmatched = element('p', 'note')
  card.dataset['losses'] = ''
  card.append(pickers, result, unmatched)

  let drawn: ComparisonScene | undefined
  return ({ comparison }: Scene) => {
    card.hidden = !comparison || (!comparison.result && comparison.unmatched.length === 0)
    if (!comparison || comparison === drawn) return
    drawn = comparison
    pickers.hidden = !comparison.result
    unmatched.hidden = comparison.unmatched.length === 0
    unmatched.textContent = comparison.unmatched
      .map((name) => `${name} can't be compared: it has no full lap of the same course.`)
      .join(' ')
    result.replaceChildren(...(comparison.result ? contentsOf(comparison.result, onSpot) : []))
    if (!comparison.result) return
    for (const select of [mine, theirs]) {
      select.replaceChildren(...comparison.choices.map(({ id, label }) => new Option(label, id)))
    }
    mine.value = comparison.result.pair.mine
    theirs.value = comparison.result.pair.theirs
  }
}

function contentsOf({ mine, theirs, isPerLap, lost, spots }: Result, onSpot: LossEvents['onSpot']): HTMLElement[] {
  const [verb, preposition, tone] = lost < 0 ? ['gained', 'on', 'gained'] : ['lost', 'to', 'lost']
  const headline = element(
    'p',
    'headline',
    element('span', 'who', `${mine} ${verb}`),
    ' ',
    element('strong', tone, duration(lost)),
    element('span', 'per', isPerLap ? ' per lap' : ''),
    ' ',
    element('span', 'who', `${preposition} ${theirs}`),
  )
  headline.dataset['headline'] = ''
  const worst = Math.max(...spots.map((spot) => spot.lost))
  const list = element('ol', 'spots', ...spots.map((spot) => element('li', '', spotButton(spot, worst, onSpot))))
  const title = spots.length > 0 ? 'Costliest 100 m stretches' : 'No 100 m stretch cost more than 1 second'
  return [headline, element('h2', '', title), list]
}

function spotButton(spot: CourseStretch, worst: number, onSpot: LossEvents['onSpot']): HTMLButtonElement {
  const range = `${String(spot.fromMeters)}–${String(spot.toMeters)} m`
  const bar = element('span', 'bar')
  bar.style.setProperty('--share', String(spot.lost / worst))
  const created = button('spot', () => { onSpot(spot) }, element('span', '', range), bar, element('strong', '', `+${duration(spot.lost)}`))
  created.dataset['spot'] = range
  created.dataset['lostMs'] = String(spot.lost)
  return created
}

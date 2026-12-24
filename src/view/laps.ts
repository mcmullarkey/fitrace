/** The comparison view: choose which two laps or averages to compare. */
import { element } from './dom.ts'
import { headlineOf } from './headline.ts'
import type { ComparisonResult, Pair, Scene } from './scene.ts'

export function createLaps(container: HTMLElement, onPair: (pair: Pair) => void) {
  const mine = element('select', '')
  const theirs = element('select', '')
  for (const select of [mine, theirs]) {
    select.addEventListener('change', () => { onPair({ mine: mine.value, theirs: theirs.value }) })
  }
  const answer = element('div', '')
  const legend = element('p', 'note', 'Orange is where time was lost, blue is where it was gained.')
  container.append(element('label', 'field', 'Compare', mine), element('label', 'field', 'With', theirs), answer, legend)

  let drawn: ComparisonResult | undefined
  return ({ view, comparison }: Scene) => {
    const result = comparison?.result
    container.hidden = view !== 'Laps' || !result
    if (!comparison || !result || result === drawn) return
    drawn = result
    for (const select of [mine, theirs]) {
      select.replaceChildren(...comparison.choices.map(({ id, label }) => new Option(label, id)))
    }
    mine.value = result.pair.mine
    theirs.value = result.pair.theirs
    answer.replaceChildren(headlineOf(result))
  }
}

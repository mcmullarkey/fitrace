/** The one-sentence answer: who lost how much to whom. */
import { duration, element } from './dom.ts'
import type { ComparisonResult } from './scene.ts'

export function headlineOf({ mine, theirs, isPerLap, lost }: ComparisonResult): HTMLElement {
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
  return headline
}

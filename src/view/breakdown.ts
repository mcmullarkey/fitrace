/** Where inside one stretch the time went: a sentence, then a bar for each part. */
import { millis } from '../core/units.ts'
import { duration, element, signedDuration } from './dom.ts'
import { heatColor } from './loss-color.ts'
import type { HotSpot, StretchPart } from './scene.ts'

export function rateOf({ parts, msPer100m }: HotSpot): string[] {
  return parts.length < 2 ? [] : [`${duration(msPer100m)} per 100 m`]
}

export function breakdownOf(stretch: HotSpot): HTMLElement {
  const { parts, lost } = stretch
  const verdict = element('p', 'verdict', verdictOn(stretch))
  verdict.dataset['verdict'] = ''
  const breakdown = element('div', 'breakdown', verdict)
  if (parts.length < 2) return breakdown
  const isGain = lost < 0
  const largest = Math.max(1, ...parts.map(({ share }) => share))
  const heading = element('tr', '', ...['Where', isGain ? 'Share of gain' : 'Share of loss', 'Per 100 m'].map((title) => element('th', '', title)))
  breakdown.append(
    element(
      'table',
      '',
      element('thead', '', heading),
      element('tbody', '', ...parts.map((part) => rowFor(part, largest, isGain))),
    ),
  )
  return breakdown
}

function rowFor(part: StretchPart, largest: number, isGain: boolean): HTMLElement {
  const bar = element('span', 'share-bar')
  bar.style.width = `${String((part.share / largest) * 60)}%`
  bar.style.backgroundColor = heatColor(part.intensity, isGain)
  const share = element('td', 'share', bar, element('span', '', `${String(part.share)}%`))
  const row = element(
    'tr',
    part.isHot ? 'hot' : '',
    element('td', '', `${String(part.fromMeters)}–${String(part.toMeters)} m`),
    share,
    element('td', '', signedDuration(part.msPer100m)),
  )
  row.dataset['part'] = String(part.share)
  return row
}

function verdictOn({ isKnown, lost, parts, fromMeters, toMeters }: HotSpot): string {
  if (!isKnown) return "This stretch can't be compared: part of it is off course or has no data. Try a shorter one."
  const verb = lost < 0 ? 'gained' : 'lost'
  if (parts.length < 2) return `All of it was ${verb} within ${String(toMeters - fromMeters)} m, too short to split further.`
  const hot = parts.filter(({ isHot }) => isHot)
  if (hot.length === 0) return `Time was ${verb} fairly evenly: no part stands out.`
  const sum = (valueOf: (part: StretchPart) => number) => hot.reduce((total, part) => total + valueOf(part), 0)
  const meters = sum((part) => part.toMeters - part.fromMeters)
  const amount = duration(millis(sum((part) => part.lost)))
  return `${String(sum(({ share }) => share))}% of it was ${verb} in just ${String(meters)} m: ${amount}.`
}

/** One lasting card per rider, so typing in an offset box survives a redraw. */
import type { Position } from '../core/position.ts'
import { parseSeconds, type Seconds } from '../core/units.ts'
import { button, element, signedDuration } from './dom.ts'
import { colorOf, initialOf, type LiveGap, type NamedSuggestion, type Scene, type SceneRider } from './scene.ts'

export type OnOffset = (riderIndex: number, offset: Seconds) => void

type Row = { readonly item: HTMLLIElement; readonly show: (rider: SceneRider) => void }

const STATUS_WORDS: Record<Position['status'], string> = {
  NotStarted: 'Not started',
  Live: 'Live',
  Gap: 'No data',
  Finished: 'Finished',
}

export function createLegend(container: HTMLElement, onOffset: OnOffset) {
  const rows: Row[] = []
  return ({ riders }: Scene) => {
    container.hidden = riders.length === 0
    riders.forEach((rider, index) => {
      const row = rows[index] ?? createRow(index, onOffset)
      if (rows[index] === undefined) {
        rows.push(row)
        container.append(row.item)
      }
      row.show(rider)
    })
  }
}

function createRow(index: number, onOffset: OnOffset): Row {
  const badge = element('span', 'badge')
  badge.style.backgroundColor = colorOf(index)
  const status = element('span', 'status')
  const name = element('span', 'name')
  const title = element('span', 'rider', name, element('span', 'separator', ' · '), status)
  title.dataset['rider'] = ''
  const gap = element('strong', 'gap')
  gap.dataset['gap'] = ''

  const box = element('input', '')
  box.type = 'number'
  box.step = '1'
  const suggestion = element('p', 'note')
  let offsetInUse = ''
  let suggested: Seconds | undefined
  const useSuggested = button('quiet', () => {
    if (suggested !== undefined) onOffset(index, suggested)
  }, 'Use suggested')
  box.addEventListener('input', () => {
    const offset = parseSeconds(box.value)
    if (offset !== undefined) onOffset(index, offset)
  })
  box.addEventListener('blur', () => { box.value = offsetInUse })

  const summary = element('summary', '')
  const timing = element(
    'details',
    'timing',
    summary,
    element('label', '', 'Show this rider ', box, ' s later'),
    element('p', 'note', 'Use a minus sign for earlier.'),
    suggestion,
    useSuggested,
  )

  return {
    item: element('li', 'card', badge, title, gap, timing),
    show: (rider) => {
      badge.textContent = initialOf(rider.name)
      name.textContent = rider.name
      title.title = rider.name
      box.ariaLabel = `Offset for ${rider.name} in seconds`
      status.textContent = STATUS_WORDS[rider.position.status]
      gap.textContent = gapText(rider.gap)
      offsetInUse = String(rider.offset)
      suggested = rider.suggestion?.offset
      summary.textContent = rider.offset === 0 ? 'Adjust timing' : `Timing adjusted by ${offsetInUse} s`
      if (parseSeconds(box.value) !== rider.offset) box.value = offsetInUse
      suggestion.textContent = rider.suggestion ? explain(rider.suggestion) : ''
      suggestion.hidden = rider.suggestion === undefined
      useSuggested.hidden = suggested === undefined || suggested === rider.offset
    },
  }
}

function gapText(gap: LiveGap | undefined): string {
  if (!gap) return ''
  return gap.kind === 'Leader' ? 'Leader' : signedDuration(gap.by)
}

function explain({ offset, reason, reference }: NamedSuggestion): string {
  switch (reason) {
    case 'RecordedTogether':
      return `Suggested ${String(offset)}: recorded at the same time as ${reference}`
    case 'StartsLinedUp':
      return `Suggested ${String(offset)}: lines up its start with ${reference}`
  }
}

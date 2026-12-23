/** One lasting offset box per rider, so typing survives a redraw. */
import { parseSeconds, type Seconds } from '../core/units.ts'
import { button, element } from './dom.ts'
import type { NamedSuggestion, Scene, SceneRider } from './scene.ts'

export type OnOffset = (riderIndex: number, offset: Seconds) => void

type Row = { readonly item: HTMLLIElement; readonly show: (rider: SceneRider) => void }

export function createTiming(container: HTMLElement, onOffset: OnOffset) {
  const rows: Row[] = []
  return ({ riders }: Scene) => {
    for (const { item } of rows.splice(riders.length)) item.remove()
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
  const name = element('strong', '')
  const box = element('input', '')
  box.type = 'number'
  box.step = '1'
  const suggestion = element('p', 'note')
  let offsetInUse = ''
  let suggested: Seconds | undefined
  const useSuggested = button('secondary', () => {
    if (suggested !== undefined) onOffset(index, suggested)
  }, 'Use suggested')
  box.addEventListener('input', () => {
    const offset = parseSeconds(box.value)
    if (offset !== undefined) onOffset(index, offset)
  })
  box.addEventListener('blur', () => { box.value = offsetInUse })
  return {
    item: element('li', '', element('label', '', 'Show ', name, ' ', box, ' seconds later'), suggestion, useSuggested),
    show: (rider) => {
      name.textContent = rider.name
      box.ariaLabel = `Offset for ${rider.name} in seconds`
      offsetInUse = String(rider.offset)
      suggested = rider.suggestion?.offset
      if (parseSeconds(box.value) !== rider.offset) box.value = offsetInUse
      suggestion.textContent = rider.suggestion ? explain(rider.suggestion) : ''
      suggestion.hidden = rider.suggestion === undefined
      useSuggested.hidden = suggested === undefined || suggested === rider.offset
    },
  }
}

function explain({ offset, reason, reference }: NamedSuggestion): string {
  switch (reason) {
    case 'RecordedTogether':
      return `Suggested ${String(offset)}: recorded at the same time as ${reference}`
    case 'StartsLinedUp':
      return `Suggested ${String(offset)}: lines up its start with ${reference}`
  }
}

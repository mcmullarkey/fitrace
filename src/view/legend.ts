/** One lasting row per rider, so typing in an offset box survives a redraw. */
import type { Position } from '../core/position.ts'
import { parseSeconds, type Seconds } from '../core/units.ts'
import { colorOf, type NamedSuggestion, type SceneRider } from './scene.ts'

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
  return (riders: readonly SceneRider[]) => {
    riders.forEach((rider, index) => {
      const row = rows[index] ?? createRow(index, rider.name, onOffset)
      if (rows[index] === undefined) {
        rows.push(row)
        container.append(row.item)
      }
      row.show(rider)
    })
  }
}

function createRow(index: number, name: string, onOffset: OnOffset): Row {
  const swatch = document.createElement('span')
  swatch.className = 'swatch'
  swatch.style.backgroundColor = colorOf(index)
  const status = document.createElement('span')
  status.dataset['rider'] = ''

  const box = document.createElement('input')
  box.type = 'number'
  box.step = '1'
  box.ariaLabel = `Offset for ${name} in seconds`
  const label = document.createElement('label')
  label.append('Offset ', box, ' s')

  const suggestion = document.createElement('p')
  const useSuggested = document.createElement('button')
  useSuggested.type = 'button'
  useSuggested.textContent = 'Use suggested'

  let offsetInUse = ''
  let suggested: Seconds | undefined
  box.addEventListener('input', () => {
    const offset = parseSeconds(box.value)
    if (offset !== undefined) onOffset(index, offset)
  })
  box.addEventListener('blur', () => {
    box.value = offsetInUse
  })
  useSuggested.addEventListener('click', () => {
    if (suggested !== undefined) onOffset(index, suggested)
  })

  const item = document.createElement('li')
  item.append(swatch, status, label, suggestion, useSuggested)

  return {
    item,
    show: (rider) => {
      status.textContent = `${name} · ${STATUS_WORDS[rider.position.status]}`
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

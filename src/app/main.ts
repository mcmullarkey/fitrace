/** Holds the loaded rides and settings, and redraws the view when they change. */
import { positionAt } from '../core/position.ts'
import { latestStart, type Track } from '../core/track.ts'
import { readCsv, type ReadResult } from '../readers/csv.ts'
import { createView } from '../view/index.ts'
import type { FileProblem, Scene } from '../view/scene.ts'

type Rider = { readonly name: string; readonly track: Track }
type State = {
  readonly riders: readonly Rider[]
  readonly problems: readonly FileProblem[]
  readonly showTiles: boolean
}

let state: State = { riders: [], problems: [], showTiles: true }

const render = createView({
  onFiles: (files) => void addFiles(files),
  onShowTiles: (showTiles) => {
    update({ ...state, showTiles })
  },
})

function update(next: State): void {
  state = next
  render(sceneOf(state))
}

async function addFiles(files: readonly File[]): Promise<void> {
  const loaded = await Promise.all(files.map(readFile))
  update({
    ...state,
    riders: [...state.riders, ...loaded.flatMap(({ riders }) => riders)],
    problems: [...state.problems, ...loaded.flatMap(({ problems }) => problems)],
  })
}

async function readFile(file: File): Promise<Pick<State, 'riders' | 'problems'>> {
  const text = await file.text().catch(() => undefined)
  if (text === undefined) {
    return { riders: [], problems: [{ file: file.name, message: 'could not be read' }] }
  }
  const result = readCsv(text)
  const name = file.name.replace(/\.csv$/i, '')
  return {
    riders: result.kind === 'loaded' ? [{ name, track: result.track }] : [],
    problems: messagesOf(result).map((message) => ({ file: file.name, message })),
  }
}

function messagesOf(result: ReadResult): string[] {
  const refusal = result.kind === 'refused' ? [`refused, ${result.reason}`] : []
  const { skipped } = result
  const summary = skipped.length > 0 ? [`skipped rows: ${String(skipped.length)}`] : []
  const rows = skipped.map(({ line, reason }) => `line ${String(line)}, ${reason}`)
  return [...refusal, ...summary, ...rows]
}

function sceneOf({ riders, problems, showTiles }: State): Scene {
  const [first, ...rest] = riders
  if (!first) return { riders: [], time: undefined, problems, showTiles }
  const time = latestStart([first.track, ...rest.map(({ track }) => track)])
  return {
    riders: riders.map((rider) => ({ ...rider, position: positionAt(rider.track, time) })),
    time,
    problems,
    showTiles,
  }
}

update(state)

/** Holds the loaded rides and settings, and redraws the view when they change. */
import { positionAt } from '../core/position.ts'
import { nearestIn, timelineOf, type Timeline } from '../core/timeline.ts'
import type { Track } from '../core/track.ts'
import type { Millis } from '../core/units.ts'
import { readCsv, type ReadResult } from '../readers/csv.ts'
import { createView } from '../view/index.ts'
import type { FileProblem, Scene } from '../view/scene.ts'

type Rider = { readonly name: string; readonly track: Track }
type State = {
  readonly riders: readonly Rider[]
  readonly time: Millis | undefined
  readonly problems: readonly FileProblem[]
  readonly showTiles: boolean
}

let state: State = { riders: [], time: undefined, problems: [], showTiles: true }

const render = createView({
  onFiles: (files) => void addFiles(files),
  onTime: (time) => {
    update({ ...state, time })
  },
  onShowTiles: (showTiles) => {
    update({ ...state, showTiles })
  },
})

function update(next: State): void {
  state = withTimeInRange(next)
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

function withTimeInRange(next: State): State {
  const timeline = timelineFor(next.riders)
  if (!timeline) return next
  return { ...next, time: nearestIn(timeline, next.time ?? timeline.start) }
}

function timelineFor(riders: readonly Rider[]): Timeline | undefined {
  const [first, ...rest] = riders
  return first && timelineOf([first.track, ...rest.map(({ track }) => track)])
}

function sceneOf({ riders, time, problems, showTiles }: State): Scene {
  const timeline = timelineFor(riders)
  if (!timeline || time === undefined) {
    return { riders: [], playhead: undefined, problems, showTiles }
  }
  return {
    riders: riders.map((rider) => ({ ...rider, position: positionAt(rider.track, time) })),
    playhead: { timeline, time },
    problems,
    showTiles,
  }
}

update(state)

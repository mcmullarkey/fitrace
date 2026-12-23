/** Holds the loaded rides and settings, and redraws the view when they change. */
import { analyze, comparisonScene, type Analysis } from './comparison.ts'
import { ridePositionAt, suggestOffset, type Ride } from '../core/ride.ts'
import { nearestIn, timelineOf, type Timeline } from '../core/timeline.ts'
import type { Track } from '../core/track.ts'
import { seconds, type Millis } from '../core/units.ts'
import { readCsv, type ReadResult } from '../readers/csv.ts'
import { createView } from '../view/index.ts'
import type { ComparisonScene, FileProblem, NamedSuggestion, Pair, Scene } from '../view/scene.ts'

type LoadedFile = { readonly name: string; readonly track: Track }
type Rider = Ride & { readonly name: string; readonly suggestion: NamedSuggestion | undefined }
type State = {
  readonly riders: readonly Rider[]
  readonly time: Millis | undefined
  readonly problems: readonly FileProblem[]
  readonly showTiles: boolean
  readonly analysis: Analysis | undefined
  readonly comparison: ComparisonScene | undefined
}

let state: State = {
  riders: [],
  time: undefined,
  problems: [],
  showTiles: true,
  analysis: undefined,
  comparison: undefined,
}

const render = createView({
  onFiles: (files) => void addFiles(files),
  onTime: (time) => {
    update({ ...state, time })
  },
  onOffset: (riderIndex, offset) => {
    const riders = state.riders.map((r, index) => (index === riderIndex ? { ...r, offset } : r))
    update({ ...state, riders })
  },
  onPair: (pair) => {
    update(withPair(state, pair))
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
  const riders = loaded.flatMap(({ rides }) => rides).reduce(withRider, state.riders)
  const problems = [...state.problems, ...loaded.flatMap((file) => file.problems)]
  const analysis = analyze(riders)
  update(withPair({ ...state, riders, problems, analysis }, analysis?.suggestedPair))
}

function withPair(next: State, pair: Pair | undefined): State {
  return { ...next, comparison: next.analysis && comparisonScene(next.analysis, pair) }
}

function withRider(riders: readonly Rider[], { name, track }: LoadedFile): readonly Rider[] {
  const [first] = riders
  const suggestion = first && { ...suggestOffset(track, first.track), reference: first.name }
  return [...riders, { name, track, suggestion, offset: suggestion?.offset ?? seconds(0) }]
}

async function readFile(file: File): Promise<{ rides: LoadedFile[]; problems: FileProblem[] }> {
  const text = await file.text().catch(() => undefined)
  if (text === undefined) {
    return { rides: [], problems: [{ file: file.name, message: 'could not be read' }] }
  }
  const result = readCsv(text)
  const name = file.name.replace(/\.csv$/i, '')
  return {
    rides: result.kind === 'loaded' ? [{ name, track: result.track }] : [],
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
  return first && timelineOf([first, ...rest])
}

function sceneOf({ riders, time, problems, showTiles, comparison }: State): Scene {
  const timeline = timelineFor(riders)
  if (!timeline || time === undefined) {
    return { riders: [], playhead: undefined, comparison: undefined, problems, showTiles }
  }
  return {
    riders: riders.map((rider) => ({ ...rider, position: ridePositionAt(rider, time) })),
    playhead: { timeline, time },
    comparison,
    problems,
    showTiles,
  }
}

update(state)

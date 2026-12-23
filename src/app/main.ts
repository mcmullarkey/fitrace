/** Holds the loaded rides and settings, and redraws the view when they change. */
import { analyze, comparisonScene, gapsAt, measure, type Analysis } from './comparison.ts'
import { shortNames } from './names.ts'
import { ridePositionAt, suggestOffset, type Ride, type Suggestion } from '../core/ride.ts'
import { nearestIn, timelineOf, type Timeline } from '../core/timeline.ts'
import type { Track } from '../core/track.ts'
import { seconds, type Millis } from '../core/units.ts'
import { readCsv, type ReadResult } from '../readers/csv.ts'
import { createView } from '../view/index.ts'
import type { ComparisonScene, CourseStretch, FileProblem, Pair, Scene, ViewName } from '../view/scene.ts'

type LoadedFile = { readonly name: string; readonly track: Track }
type Rider = Ride & {
  readonly file: string
  readonly name: string
  readonly suggestion: Suggestion | undefined
}
type State = {
  readonly riders: readonly Rider[]
  readonly time: Millis | undefined
  readonly problems: readonly FileProblem[]
  readonly showTiles: boolean
  readonly analysis: Analysis | undefined
  readonly comparison: ComparisonScene | undefined
  readonly selection: CourseStretch | undefined
  readonly view: ViewName
  readonly showAllSpots: boolean
}

const NO_RIDES: State = {
  riders: [],
  time: undefined,
  problems: [],
  showTiles: true,
  analysis: undefined,
  comparison: undefined,
  selection: undefined,
  view: 'Replay',
  showAllSpots: false,
}

let state = NO_RIDES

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
  onSelect: (range) => {
    const { analysis, comparison } = state
    const pair = comparison?.result?.pair
    update({ ...state, selection: range && analysis && pair && measure(analysis, pair, range) })
  },
  onView: (view) => {
    update({ ...state, view, selection: undefined })
  },
  onMoreSpots: (showAllSpots) => {
    update({ ...state, showAllSpots })
  },
  onStartOver: () => {
    update({ ...NO_RIDES, showTiles: state.showTiles })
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
  const riders = withShortNames(loaded.flatMap(({ rides }) => rides).reduce(withRider, state.riders))
  const problems = [...state.problems, ...loaded.flatMap((file) => file.problems)]
  const analysis = analyze(riders)
  const next = withPair({ ...state, riders, problems, analysis }, analysis?.suggestedPair)
  update({ ...next, view: next.comparison?.result ? state.view : 'Replay' })
}

function withPair(next: State, pair: Pair | undefined): State {
  return { ...next, selection: undefined, comparison: next.analysis && comparisonScene(next.analysis, pair) }
}

function withRider(riders: readonly Rider[], { name, track }: LoadedFile): readonly Rider[] {
  const suggestion = riders[0] && suggestOffset(track, riders[0].track)
  return [...riders, { file: name, name, track, suggestion, offset: suggestion?.offset ?? seconds(0) }]
}

function withShortNames(riders: readonly Rider[]): readonly Rider[] {
  const names = shortNames(riders.map(({ file }) => file))
  return riders.map((rider, index) => ({ ...rider, name: names[index] ?? rider.file }))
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

function sceneOf(current: State): Scene {
  const { riders, time, analysis } = current
  const timeline = timelineFor(riders)
  if (!timeline || time === undefined) return { ...shared(current), riders: [], playhead: undefined }
  const gaps = analysis ? gapsAt(analysis, riders, time) : []
  return {
    ...shared(current),
    playhead: { timeline, time },
    riders: riders.map((rider, index) => ({
      ...rider,
      position: ridePositionAt(rider, time),
      gap: gaps[index],
      suggestion: rider.suggestion && { ...rider.suggestion, reference: riders[0]?.name ?? '' },
    })),
  }
}

function shared({ comparison, selection, problems, showTiles, view, showAllSpots }: State) {
  return { comparison, selection, problems, showTiles, view, showAllSpots }
}

update(state)

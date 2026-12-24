# fitrace v1 spec

Status: accepted, 2026-12-22

fitrace replays several recorded rides on one map. You load the files, drag a
time slider, and see where every rider was at that moment.

"Correct" means the software matches this document. If this document is wrong,
change it first.

Related: [rider status diagram](state-diagram.md),
[ADR-0001](adr/0001-typescript-core-with-lean-model.md)

## What the user can do

1. Load one or more FIT or CSV files from their computer.
2. See each ride's path on a map, with one colored dot per rider.
3. Drag a slider to choose the time. Every dot shows that same time.
4. Set each rider's offset in whole seconds, starting from a suggested value.
5. See where on the course one ride or lap lost time to another, and pick any
   stretch to see how much was lost there and in which part of it.
6. Turn off street map tiles.

Not in v1: play button, statistics, accounts, a server, or saved sessions.

## Definitions

- **Time**: integer milliseconds since 1970-01-01 UTC (`Millis`).
- **Coordinate**: integer count of 0.0000001 degrees. Latitude (`LatE7`) and
  longitude (`LonE7`) are different types, so they cannot be swapped.
- **Sample**: a time, a latitude and a longitude.
- **Track**: the samples of one ride. A track can only be built if it satisfies
  P1.
- **Hole**: the time between two neighboring samples.
- **Offset `d`**: moves a rider on the shared timeline. With `d` = +5 s, the
  rider reaches every point 5 s later on the slider.

## positionAt

`positionAt(track, u)` returns exactly one of these, where `u` is a time on the
rider's own recording:

| Condition | Result |
|---|---|
| `u` is before the first sample | `NotStarted` |
| `u` is after the last sample | `Finished`, carrying the last sample |
| `u` equals a sample's time | `Live` at that sample |
| `u` is inside a hole of 5,000 ms or less | `Live`, interpolated |
| `u` is inside a hole of more than 5,000 ms | `Gap` |

At slider time `t`, a rider with offset `d` is shown at
`positionAt(track, t - d)`.

Interpolation between samples `a` and `b` applies to latitude and longitude
separately:

```
a + floor((b - a) * (u - time_a) / (time_b - time_a))
```

`floor` rounds toward negative infinity. The product stays below 9 × 10^12, so
JavaScript represents it exactly. That relies on the 5,000 ms limit and on the
180° rule in P1.

## Suggested offset

The first ride loaded starts at 0. Each later ride is compared with that first
ride, using only the recorded times:

| Recordings | Suggested offset | Why |
|---|---|---|
| overlap, even at one instant | 0 | the timestamps already hold the real gap |
| do not overlap | the whole seconds that line up the first samples | nothing else to go on |

The suggestion is applied when the ride loads and stays visible with its reason.
The user can type any other whole number, or return to the suggestion with one
click. The files cannot show whether a device's clock was wrong.

## Where the time went

Rides are compared by place, not by clock. See
[ADR-0003](adr/0003-compare-by-place.md).

- **Course:** the first ride loaded defines it. If that ride covers the same loop
  about twice or more, the course is one lap; otherwise it is the whole ride. A
  loop is at least 200 m long and more than 60 m across.
- **Laps:** every ride is cut each time it crosses the start line in the course's
  direction. A cut counts as a lap if its length is within 20% of the course's.
- **Choices:** a rider's average lap, or any single lap.
- **Default:** the first rider against the second, both on average. With one
  rider, their slowest lap against their fastest.
- **Colors:** in Pick a stretch and Compare laps, the course is orange where time was lost, blue where it was gained
  and grey where it was even.
- **Costliest spots:** up to five stretches of at most 100 m that do not overlap,
  each costing at least 1 s, worst first. They can begin anywhere, so a slow corner
  is never split between two blocks. Each is cut down to the part that holds at
  least 95% of its loss, so a stop is listed where it happened.
- **Known:** a stretch is known only if both laps were recorded, and within 25 m of
  that part of the course, all the way through it. An average is known only where
  every lap in it is. See [ADR-0006](adr/0006-known-between-points.md).
- **Unknown:** unknown stretches are dashed and never listed as a spot. If 1 s or
  more was lost or gained in them, the panel says how much.
- **Paused recorder:** a silence that ends within 5 m of where it began counts as a
  stop there, so its time is known.
- **Picking a stretch:** drag along the course on the map, drag across the time-gap
  chart, or move the Start and End sliders. The map zooms in on release. A drag
  stops at the start line.
- **Parts:** a spot or picked stretch is split into at most 8 parts of equal length,
  at least 10 m each. Each shows its share of the loss and its loss per 100 m.
  Shares are whole percentages of the time lost in the parts that lost time, and add
  up to 100. If the stretch gained time overall, they are shares of the gain.
- **Parts that stand out:** those that lost at least 1.5 times as much per meter as
  the stretch on average, and at least 0.5 s more than an even share. If there are
  none, the loss is called fairly even.
- **On the map:** parts are thicker and darker the more they lost per meter compared
  with that stretch's average, so color alone is never needed. Thickness compares
  parts of one stretch, not one spot with another.
- **Live gap:** each rider shows how long ago the leader was at the same place on
  the same lap. The leader is the rider furthest along. There is no gap before the
  start line, after a missing lap, or where the place is unknown.
- A rider with no full lap of the course is named as not comparable.
- Standing within 5 m for 5 s or longer counts as one place, so GPS wander adds no
  distance.

| | Property | Checked by |
|---|---|---|
| L1 | Section losses add up exactly to the total time lost. | property tests; Lean planned |
| L2 | Swapping the two sides turns every loss into an equal gain. | property tests; Lean planned |
| L3 | Comparing a lap with itself shows no loss anywhere. | property tests; Lean planned |
| L4 | Moving a whole ride in time changes nothing. | unit test |
| L5 | The live gap at the finish equals the head start plus the time lost on every lap. | unit and browser tests |
| L6 | Sections run from start to finish without gaps or overlaps, differ in length by at most one course step, and each holds exactly the time lost between its ends. | property tests; Lean planned |
| L7 | A section is known only if every piece of it is known on both sides. | property tests; Lean planned |
| L8 | Parts cover their stretch exactly, their losses add up to its loss, and their shares add up to 100%. | property tests |

## Properties

| | Property | Checked by |
|---|---|---|
| P1 | **Valid track.** At least one sample; times strictly increase; latitude is within ±90° and longitude within ±180°; neighboring longitudes differ by at most 180°. | types, property tests |
| P2 | **Right pair.** From one sample until the next, the result comes from exactly those two. Before the first sample it is `NotStarted`; at the last it is `Live` there; after it, `Finished` there. At any sample's time it is `Live` at that sample. | Lean, comparison |
| P3 | **On schedule.** Inside a hole of 5,000 ms or less, the result is `Live`, within 1e-7 degrees of steady straight-line travel between the two samples, and never outside them. | Lean, comparison |
| P4 | **No invention.** Strictly inside a hole longer than 5,000 ms, the result is `Gap`. | Lean, comparison |
| P5 | **Offset.** Adding `d` to every sample time and asking at `t` gives the same result as asking the original track at `t - d`. | property tests |
| P6 | **Independence.** Loading, removing or offsetting one rider never changes another rider's result at a given slider time. | property tests |
| P7 | **Nothing silently dropped.** Every non-blank CSV row, and every FIT record, becomes one sample or one reported error. | property tests |

P2 to P4 cover every time exactly once. They are proven about Lean generated from
`src/core/position.ts`, for every track that satisfies P1. "Comparison" means
running that Lean and the TypeScript on the same random rides and requiring
identical results. See [ADR-0005](adr/0005-prove-generated-lean.md) for what is
still trusted.

### Reading FIT

| | Property | Evidence |
|---|---|---|
| F1 | **Exact.** A ride written in any supported layout reads back identically. | property tests |
| F2 | **Cut files are safe.** A file cut at any byte gives the start of the ride and a warning. | property tests, every length |
| F3 | **Damage is noticed.** Changing any one byte gives a warning or a refusal. | property tests |
| F4 | **Never crashes.** Any bytes give a track or a refusal. | property tests |
| F5 | **Agrees with others.** Every record matches an independent decoder. | `npm run verify:samples`, 115 public files |

## FIT input

- Only the time, latitude and longitude of `record` messages are used. Laps are
  found from positions, as for CSV.
- Angles are whole numbers of 180/2³¹ degrees. They convert to 1e-7 degrees as
  exact fractions, rounded to nearest, ties away from zero.
- Joined files read as one ride. Both byte orders, compressed times and developer
  fields are supported.
- A record is reported and skipped if it has no calendar time, no position, a
  latitude past 90°, or a time not later than the previous accepted sample.
- A file that ends early, has a wrong checksum or stops making sense still loads
  what was readable, with a warning. In such a file, a time more than a day after
  the previous sample is skipped, because it is more likely damage than a pause.
- A file with no positions, such as an indoor ride, is refused with that reason.
- ZIP and GZIP files are refused with advice to unzip them.

## CSV input

- The header must contain `timestamp`, `lat` and `lon`, in any order. Other
  columns are ignored.
- Timestamps are ISO 8601 in UTC, ending in `Z`, with at most three fractional
  digits.
- Coordinates are decimal degrees, converted from text without going through
  floating point. Digits past the seventh round to nearest, ties away from zero.
- Quoted fields are not supported. A row containing `"` is an error.
- A byte order mark and Windows line endings are accepted.

A row is reported and skipped if it has the wrong number of fields, a missing or
invalid required value, or a time not later than the previous accepted sample.
The page shows how many rows were skipped for each reason, with the first three
line numbers. Refusals and damage are red; skipped rows are not.

The whole file is refused, with a reason, if a required column is missing, no
valid samples remain, or neighboring longitudes differ by more than 180°.

## Views

Each view answers one question and shows nothing else.

| View | Question | Panel | Map |
|---|---|---|---|
| Replay | how did the race unfold? | clock and live gaps, with the slider below | each ride's path and dot |
| Where I lost time | where did the time go? | the total, and the 3 costliest spots, or up to 5 on request; a clicked spot shows its parts | grey course, with only the listed spots colored and numbered |
| Pick a stretch | what happened in this bit? | the time lost there and its parts, with the time-gap chart below | the course colored by time lost or gained, and the picked stretch by its parts |
| Compare laps | how do any two laps differ? | lap pickers, with the time-gap chart below | the course colored by time lost or gained |

- Replay opens first, and adding a ride keeps the current view. If rides cannot be
  compared, only Replay is offered, with the reason. For a one-way course, "Compare laps" reads "Compare
  rides".
- Settings holds the street map switch, rider timing and removing all rides.
- Clicking a spot zooms in as far as it fits and outlines it. A double-click zooms the
  map in four times closer, and a label on the map says so in every view. "Show whole
  course" appears on the map once part of the course is out of sight.
- The laps chosen in Compare laps are also used by the two views before it.
- Text is at least 16 px, controls are at least 44 px tall, and text contrast is
  at least 4.5 to 1. Map attribution is exempt. A browser test checks every view.
- On a narrow screen the slider sits directly under the map, and both fit on screen
  together. Touch screens leave out keyboard and double-click hints, and offer every
  file, because some phones hide file types they do not know.
- When the window changes size or a phone is turned, a map showing the whole course
  still shows all of it.
- Nothing requires dragging: every slider takes arrow keys, including the two
  that pick a stretch.

## Screen behavior

- The slider runs from the earliest offset start to the latest offset finish,
  widened to whole seconds, in steps of 1 s. It begins at the start.
- Changing a rider or offset recalculates the range. The selected time stays put
  unless it falls outside the new range; then it moves to the nearest end.
- A clock shows time since the start of the slider, with UTC beneath it.
- Files can be picked or dropped anywhere on the page.
- Riders are named after their files, without any ending all the files share.
- An offset takes effect as it is typed. An unfinished entry such as `-` changes
  nothing, and leaving the box restores the offset in use.
- Each rider's legend entry shows the file name, color and status. Color is never
  the only way to identify a status.
- A solid dot is drawn only when the rider is `Live`. A `Finished` rider keeps a
  faded dot at the last sample. `NotStarted` and `Gap` have no dot. The legend
  always states the status in words.
- Opening the site with `?draw` at the end of its address draws each path only as far
  as the rider has got, in a bolder line. Nothing else changes.
- Path lines break at holes of more than 5,000 ms. A lone sample between two such
  holes has no line.

## Privacy

- Ride files are read in the browser and never uploaded.
- Map tiles are on by default. Requesting them tells the tile provider which area
  is being viewed.
- No tiles are requested before the first ride loads, so a user can turn them off
  first. Once off, no new tile requests are made. Dots and paths still work.
- The repository contains only synthetic rides. Real rides go in `rides/`, which
  is ignored by git.

## Modules

| Module | Responsibility | May import |
|---|---|---|
| `core` | tracks, `positionAt`, offsets and suggestions, slider range | nothing |
| `compare` | laps, matching by place, time lost | `core` |
| `readers/csv` | text to a track plus errors | `core` |
| `readers/fit` | FIT bytes to a track plus errors | `core` |
| `view` | map, cards, chart, slider | `core` |
| `app` | load files, hold state, connect the rest | all |

Both readers return the same `ReadResult`, and never import each other.

## Rules enforced in CI

| Banned | Where | Instead |
|---|---|---|
| imports outside the table above | everywhere | move shared types to `core` |
| `setTimeout`, `setInterval`, `requestAnimationFrame` | everywhere | redraw on user input |
| `Date` | everywhere except one time module | `Millis` |
| plain `number` for a time or coordinate | exported `core` functions (by review, not lint) | `Millis`, `LatE7`, `LonE7` |
| `any`, `as`, `!` | everywhere (`as const` is fine) | a type guard that checks the value |
| DOM, network, map library | everywhere except `view` and `app` | pass in plain data |
| lint suppressions | everywhere | fix the cause or change the rule |
| comments | everywhere except one short header per module and `//@` contracts that Lean checks | names, types, lint messages |

Each custom lint message says what to do instead. When a mistake repeats:
redesign so it cannot be written; otherwise add a lint rule; then clean up old
examples; only then write prose.

## Evidence

- **Proofs:** `npm run prove` rejects `sorry`, any new axiom, and Lean that does
  not match the TypeScript. A track satisfying the contract is shown to exist, so
  the theorems are not vacuous.
- **Comparison:** random tracks include one-sample tracks, holes of exactly 5,000
  and 5,001 ms, negative coordinates, and times on and beside samples.
- **Feature map:** `docs/feature-map.md` lists each feature, how to exercise it
  and what proves it works. A rodney script runs it and saves screenshots.
- **UI fuzzing:** after the slider works, random loads, drags and offsets check
  that every dot matches `positionAt`.

## Build order

| Slice | When I do this | I see this |
|---|---|---|
| 1 | load two CSVs | two paths, and two dots at the time the last rider starts; tiles can be turned off |
| 2 | drag the slider | both dots move to the same selected time |
| 3 | drag into a hole or past a finish | no dot in the hole, a faded dot after the finish, and paths that break at holes |
| 4 | add a second ride, then type an offset of 5 | a suggested offset with its reason, then that rider reaching every point 5 s later |
| 5 | load two rides of the same loop | the time lost per lap, the course colored by it, and the costliest spots |
| 6 | open the app | four single-purpose views, a race clock, live gaps and a measurable time-gap chart |
| 6b | click "Walk me through them" | one spot at a time, with both riders' speeds in mph; then guided loading, which asks for your ride and what to compare it with |
| 7 | run `npm run prove` | P2–P4 proven, and Lean and TypeScript agree; L1–L3 later |

Slice 1's fixed starting time is replaced by the slider in slice 2.

## Not covered

- A single picked stretch that crosses the start line.
- GPS error inside short parts. A few meters of error can move tenths of a second
  between neighboring parts, more so for single laps than for averages.
- Courses that differ by less than 25 m, such as two lines through one corner.
- A detour in the first ride loaded, which becomes part of the course. Its first and
  last 25 m count as on the course for riders who skipped it.
- A paused recorder whose rider went elsewhere and came back to the same spot. It
  counts as a stop.
- On courses over 100 km, whose pieces are longer than 50 m, a part of the course
  skipped within a single piece.
- Loops with nearby parallel sections running the same way within 25 m.
- Lap 1 includes any slow start after the line, so it is not like later laps.
- Map drawing. The map library is trusted to put a coordinate in the right place.
- Device accuracy: GPS error, and whether each device's clock was right.
- Rides that cross 180° longitude, which are refused.
- Standing still before the start. For rides from different times, the suggestion
  lines up first samples, not first movement.
- Groups from different days. Every ride is lined up with the first one, so two
  rides recorded together on another day lose the gap between their starts.
- Longitude 179.9999999 in FIT, whose code means "no position".
- A bad row with a time far in the future, in a CSV or an undamaged FIT file. The rows after it are reported as out
  of order until the times catch up.
- Any proof about the TypeScript itself. See ADR-0001.

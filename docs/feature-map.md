# Feature map

Each feature as the user sees it, how to exercise it, and what proves it works.
`npm run verify` runs every row in Chrome against the production build and saves
screenshots to `screenshots/`.

| Feature | Exercise | Proof |
|---|---|---|
| Load rides | add `rider-a.csv`, then `rider-b.csv` | two paths; the time is 10:00:00 UTC, when only rider-a has started, so one dot |
| Slider | visit all 66 positions in shuffled order | at each one, the time shown and both dots match `positionAt` |
| Draw as ridden | open the site with `?draw`, then move the slider | each path grows with its rider; without `?draw`, whole paths show from the start |
| Long holes | add `rider-c.csv`, which has a 5 s and a 6 s hole | its path breaks only at the 6 s hole; inside it there is no dot and the legend says "No data" |
| Finish | move the slider past a rider's last sample | a faded dot stays there and the legend says "Finished" |
| Offset | type 5 in rider-b's offset box, then visit all 71 slider positions | rider-b is 5 s later at each one, and rider-a is unchanged |
| Suggested offset | add rider-a, then rider-b; or rider-a, then `rider-d-next-week.csv` | rider-b is suggested 0; next week's ride is suggested -601200, which lines up the starts |
| Use suggested | change the offset, then click "Use suggested" | the suggested offset is back |
| Unfinished offset | type 7, then `-`, then leave the box | the offset stays 7 and the box shows 7 again |
| Time lost to another rider | add two generated rides of one loop, where one loses 10 s per lap between 400 and 500 m | the headline says 9.5 to 10.5 s per lap, and the top spot starts within 20 m of 400 m |
| Time lost to yourself | add two rides from different months, or one ride with several laps | the later ride against the earlier; or the slowest lap against the fastest |
| Time lost where nothing was recorded | add two generated rides of one loop, one silent for 60 s on each lap while moving 48 m | no spot is listed; the panel says about 54 s was lost in a part dashed on the map |
| Pick a stretch on the map | in Pick a stretch, drag along the course from 350 to 550 m, where 10 s is lost | it reads 9.5 to 10.9 s, the map zooms in, and 8 parts add up to 100% |
| Pick a stretch on the chart | drag across the chart over the same meters | the same result; a drag elsewhere reads under 1 s |
| Pick past the start line | drag backward over the start line | the stretch stops at 0 m |
| Move the map while picking | drag away from the course | the map moves and nothing is picked |
| Parts of a spot | click a spot that includes a stop | its parts appear, and the one with the stop is thickest and darkest on the map |
| Phone | open at 390 × 664, 360 × 560 and, turned sideways, 750 × 340 with touch, and add two rides | the whole map and the slider under it are on screen together, and nothing scrolls sideways |
| Double-click to zoom | double-click the map in each view | the map zooms in, and "Show whole course" returns |
| Return from a spot | click a spot, then "Show whole course" | the map leaves and then returns to showing the whole course |
| One question per view | open each view in turn | only that view's parts are visible |
| Spot summary | load rides that differ over 800 m | the summary equals the sum of the listed spots |
| Pick without dragging | move the Start and End sliders to 350 and 550 m | the same result as dragging |
| Remove all rides | Settings, then "Remove all rides" | the first screen returns, and rides can be loaded again |
| Readability | open every view and Settings | no text under 16 px, no control under 44 px, no contrast under 4.5 |
| Live gap | generated rides 3 s apart, one losing 10 s on each of 3 laps; go to the end | the leader is marked, and the other is 32 to 34 s behind |
| Race clock | move 65 s from the start | the clock reads 1:05 |
| Drop files | drop a CSV on the page | its rider appears |
| Different courses | add rider-a, then rider-b | rider-b is named as not comparable, and no headline appears |
| Slider hint | load a ride | text under the slider says to click its dot and press ← or → to move 1 second |
| FIT rides | add two generated rides as CSV, then the same rides as FIT | "Where I lost time" reads exactly the same |
| Mixed formats | add one ride as FIT and one as CSV | they are compared |
| Cut FIT file | add the first half of a FIT file | the ride appears, with a warning that the file ends early |
| ZIP export | add a ZIP | it is refused, with advice to unzip it |
| Skipped rows | add `rider-b.csv` | the panel names line 5 and the reason |
| Refused file | add `no-latitude.csv` | the panel names the missing column; no dot appears |
| Street tiles on | add a ride | tiles are requested from OpenStreetMap |
| Street tiles off | turn tiles off, then add a ride | no other site is contacted; path and dot still appear |

Fixtures are synthetic and live in `tests/fixtures/`.

`npm run verify:samples` is separate because it downloads 115 public FIT files
into the ignored `rides/` folder. It compares every record with an independent
decoder, analyzes every ride, and checks that two watches on one 400 m running
track both measure 400 m laps.

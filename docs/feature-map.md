# Feature map

Each feature as the user sees it, how to exercise it, and what proves it works.
`npm run verify` runs every row in Chrome against the production build and saves
screenshots to `screenshots/`.

| Feature | Exercise | Proof |
|---|---|---|
| Load rides | add `rider-a.csv`, then `rider-b.csv` | two paths; the time is 10:00:00 UTC, when only rider-a has started, so one dot |
| Slider | visit all 66 positions in shuffled order | at each one, the time shown and both dots match `positionAt` |
| Long holes | add `rider-c.csv`, which has a 5 s and a 6 s hole | its path breaks only at the 6 s hole; inside it there is no dot and the legend says "No data" |
| Finish | move the slider past a rider's last sample | a faded dot stays there and the legend says "Finished" |
| Slider hint | load a ride | text under the slider says to click its dot and press ← or → to move 1 second |
| Skipped rows | add `rider-b.csv` | the panel names line 5 and the reason |
| Refused file | add `no-latitude.csv` | the panel names the missing column; no dot appears |
| Street tiles on | add a ride | tiles are requested from OpenStreetMap |
| Street tiles off | turn tiles off, then add a ride | no other site is contacted; path and dot still appear |

Fixtures are synthetic and live in `tests/fixtures/`.

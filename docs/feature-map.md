# Feature map

Each feature as the user sees it, how to exercise it, and what proves it works.
`npm run verify` runs every row in Chrome against the production build and saves
screenshots to `screenshots/`.

| Feature | Exercise | Proof |
|---|---|---|
| Load rides | add `rider-a.csv`, then `rider-b.csv` | two paths and two dots; both dots' positions match the time shown, 10:00:05 UTC |
| Skipped rows | add `rider-b.csv` | the panel names line 5 and the reason |
| Refused file | add `no-latitude.csv` | the panel names the missing column; no dot appears |
| Street tiles on | add a ride | tiles are requested from OpenStreetMap |
| Street tiles off | turn tiles off, then add a ride | no other site is contacted; path and dot still appear |

Fixtures are synthetic and live in `tests/fixtures/`.

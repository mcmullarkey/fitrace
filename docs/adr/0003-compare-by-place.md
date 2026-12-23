# ADR-0003: Compare rides by place, on one shared course

Status: accepted, 2026-12-22

## Context

Riders want to know where on the course they lose time, against someone else or
against themselves on another day. Clocks, start times, GPS noise and the number
of laps all differ between recordings.

## Options

1. **Compare at equal clock times.** Simple, but it mixes "slower here" with
   "already behind".
2. **Compare at equal distances ridden.** Recorded distance drifts between
   devices, so the same number is a different place by the end of a lap.
3. **Match by place.** Line each lap up with one shared course using dynamic time
   warping, then compare elapsed time at the same course points.

## Decision

Option 3.

- The first ride loaded defines the course. If it repeats a loop, one lap is the
  course; otherwise the whole ride is.
- Every ride is cut at the same start line and timed at the same course points.
- Elapsed times are rounded once to whole milliseconds. Losses are differences of
  those whole numbers, so sections add up exactly and nothing is lost to rounding.
- Matching lives in `compare`, which uses floating point. `core` stays exact.

## Consequences

- Offsets and dates cannot affect the result.
- Matching is a heuristic, tested against generated rides with a known answer.
  The accounting on top of it is exact, and is what Lean can prove.
- Changing which ride loads first moves the start line and can shift results by a
  second or two per lap.
- Time grows with course points squared, so points are capped at 2,000.

# ADR-0006: Known belongs to the stretch between course points

Status: accepted, 2026-12-23

## Context

Each lap has an elapsed time at every course point. We also marked each point as
known if the lap was recorded there and within 25 m. But time is lost between
points. A recorded detour that left and rejoined the course between two points, or
a silence that fell between them, was reported as an ordinary loss at that place.

## Options

1. **Keep known on points, and add special cases** for detours and for silences.
   Each new kind of doubt needs another case.
2. **More course points.** Fewer misses, never none, and matching slows with their
   square.
3. **Known belongs to each piece between two neighboring points.** A piece is known
   only if nothing the lap did during it was unrecorded or away from the course.

## Decision

Option 3. Every recorded position of the lap is checked, not only those nearest to
course points. A silence that ends within 5 m of where it began counts as a stop,
because many recorders pause at red lights.

## Consequences

- `ms` has one entry per course point. `isKnown` has one per piece, so one fewer.
- One function, `sectionBetween`, decides both the time lost and whether it is known.
- Slightly more of a sparse recording is unknown: 13.9% instead of 12.9% over 46
  public recordings.

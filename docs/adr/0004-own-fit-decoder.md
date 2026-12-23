# ADR-0004: Decode FIT ourselves, checked against another decoder

Status: accepted, 2026-12-22

## Context

Bike computers record FIT, a binary format with about a hundred message types.
We need three fields of one message: time, latitude and longitude. Recordings
are often damaged, for example when a battery dies.

## Options

1. **Garmin's JavaScript SDK.** Complete and official. Large, under Garmin's own
   license, and it returns floating-point degrees.
2. **`fit-file-parser`.** MIT. Large, decodes everything, and has the same
   floating-point problem.
3. **Our own decoder for those three fields.** Small, exact and free of
   dependencies. We must prove it right ourselves.

## Decision

Option 3. FIT stores angles as integers, and they convert to our 1e-7 degree
integers exactly, with no floating-point error.

## Consequences

- Generated files cover the layouts devices use: both byte orders, any field
  order, compressed times, developer fields and joined files.
- `npm run verify:samples` compares us with an independent decoder, Python's
  `fitdecode`, on public recordings from real devices. Those show where real
  people rode, so they are downloaded into an ignored folder, never committed.
- Laps, speed and power in the file are ignored. We find laps from positions, so
  FIT and CSV rides are treated alike.

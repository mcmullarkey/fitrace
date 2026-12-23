# Rider status

Each rider has one of four statuses at the selected time. This diagram shows what
the user sees; the exact rules are in the [spec](spec.md#positionat).

```mermaid
stateDiagram-v2
    direction LR
    NotStarted: Not started (no dot)
    Live: Live (dot on map)
    Gap: No data (no dot)
    Finished: Finished (faded dot at last sample)

    NotStarted --> Live: reach first sample
    Live --> NotStarted: go before first sample
    Live --> Gap: enter hole over 5 s
    Gap --> Live: reach sample on either side
    Live --> Finished: pass last sample
    Finished --> Live: return to last sample
```

The arrows show neighboring statuses as time moves smoothly forward or backward.
The slider can also jump straight from any status to any other.

**Status depends only on the selected time.** How the user got there does not
matter, so there is no status to store and none to get out of date.

## Boundaries

Example: a rider with samples at 0, 1, 2, 7 and 13 seconds, and no offset.

| Selected time | Status | Why |
|---|---|---|
| −1 s | Not started | before the first sample |
| 0 s | Live | exactly on the first sample |
| 1.5 s | Live | interpolated within a 1 s hole |
| 4 s | Live | the 2–7 s hole is exactly 5 s, which is allowed |
| 7 s | Live | exactly on a sample |
| 10 s | No data | the 7–13 s hole is 6 s |
| 13 s | Live | exactly on the last sample |
| 14 s | Finished | after the last sample |

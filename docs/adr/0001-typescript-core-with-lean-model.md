# ADR-0001: TypeScript core, checked against a Lean model

Status: accepted, 2026-12-22. Superseded in part by
[ADR-0005](0005-prove-generated-lean.md): the Lean is now generated from the
TypeScript, not written by hand.

## Context

fitrace is a static web page that shows where several riders were at a chosen
time. The logic most worth getting right is small: `positionAt`, a pure function
from a track and a time to a status and position. A mistake there looks plausible
on screen, so it is easy to miss.

We want strong evidence that this function is correct, and a tool that others can
build and change easily.

## Options

1. **TypeScript with tests only.** Simplest toolchain. Tests sample the
   properties but never establish them for all inputs.
2. **TypeScript plus a Lean model.** Prove the properties about a Lean version of
   `positionAt`, then compare both versions on generated inputs. The shipped code
   stays ordinary TypeScript. The link between the two is tested, not proven.
3. **Rust core with Aeneas, compiled to WebAssembly.** Proofs apply to a Lean
   translation of the real Rust code, which is a stronger link. It adds Rust,
   WebAssembly and Aeneas to the build, and requires trusting the translation.

## Decision

Option 2.

- `core` is pure TypeScript using integers for times and coordinates.
- Lean proves P2–P5 from the [spec](../spec.md#properties) for every valid track.
- CI runs both versions on the same generated inputs and requires identical
  results.
- TLA+ is not used in v1. Its strength is checking interleaved steps, and v1 has
  no playback, syncing or other concurrent behavior.

## Consequences

- We can say "the algorithm is proven, and the code agreed with it on every
  generated input". We cannot say "the code is proven".
- `positionAt` exists twice. A change to its behavior must update the spec, the
  Lean model and the TypeScript together, or CI fails.
- Integer arithmetic lets the two versions be compared exactly, with no tolerance.
- Contributors need Lean only when changing `positionAt` or its proofs.
- Reconsider option 3 if `core` grows well beyond one small function, or if the
  comparison misses a real bug.
- Reconsider TLA+ if playback, live tracking or multi-device syncing is added.

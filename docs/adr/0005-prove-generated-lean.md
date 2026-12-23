# ADR-0005: Prove Lean generated from the TypeScript

Status: accepted, 2026-12-22. Replaces the hand-written Lean model in
[ADR-0001](0001-typescript-core-with-lean-model.md).

## Context

ADR-0001 planned a second `positionAt`, written by hand in Lean. Proofs about it
would say nothing about the TypeScript if the two drifted apart.

## Options

1. **Hand-written model, compared on generated inputs.** Any Lean we like, but
   two versions to maintain.
2. **LemmaScript.** Contracts are written as `//@` lines in the TypeScript, which
   is translated to Lean. One version to maintain. It is a tech preview, and its
   Lean setup takes about 11 GB.

## Decision

Option 2 for `positionAt` and its helpers, with LemmaScript, Velvet and Lean at
fixed versions and no changes of our own. The random comparison stays, and now
tests the translation.

## Consequences

- `scripts/setup-lean.sh` installs the tools beside this repository.
  `npm run prove` regenerates the Lean, fails if the committed copy was stale,
  checks the proofs, then compares both languages on 20,000 random rides.
- We trust the translator, Lean, and that a loaded track satisfies P1. The
  translator treats numbers as unlimited integers. We prove the largest product
  is exact in JavaScript; that `Math.floor(a / b)` rounds correctly is compared,
  not proven.
- Lint allows `//@` contracts, but not the ones that assume instead of prove.
- `positionAt` is written in a form the translator accepts: helpers come first,
  and each result has its own `return`.
- Only people who change these functions need Lean.

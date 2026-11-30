# ADR 0002: Draw Positions sheets share the Do Draw release rule

Status: accepted, 2026-11-30

## Context

The 'Draw Positions' tab computes a knockout sheet from counts alone, before anyone knows which half the winner of a runner-up-less group will be drawn to. The legal bye layout depends on that unknown: for each feasible split of those winners across halves, exactly one set of runner-up slots turns into byes. The two tabs used to compute this differently — the sheet used a fixed count-based template while Do Draw releases opposite-half slots through its untick cascade — so their numbers could disagree: the sheet would print positions Do Draw's dropdowns could never offer (the 6-winners/4-runner-ups template released slots no cascade end-state reaches).

The tournament convention the tool implements composes three rules: byes go to seeds first (higher seeds before lower); seeds, byes and runner-up slots split as evenly as possible across halves and quarters; and each winner without a runner-up releases one opposite-half runner-up slot as a bye. Releases within a half commute, so a scenario's outcome depends only on the per-half counts.

## Decision

Both tabs compute releases through one shared primitive (`releaseOppositeHalfSlots` in `web/src/lib/drawScenarios.ts`): Do Draw's `deriveActivePositions` delegates to it, and 'Draw Positions' builds every feasible scenario with it. The sheet shows the most even split by default and annotates only the numbers that change per alternate distribution — phrased as the referee's card workflow (which runner-up cards to discard, which bye-pool cards go into the runner-up draw). The count-based template path remains only for the degenerate inputs (runner-ups equal to winners, or zero).

## Alternatives rejected

- **Keep a fixed template plus a note constraining the winner draw** — the sheet is generated before the winner draw, so a note constrains a draw that has already been free; and the fixed template produces layouts the cascade can never reach, so numbers would still mismatch.
- **Two implementations kept consistent by tests alone** — the calculation methods must be literally the same code; tests guard drift but shared code eliminates it.
- **Fixing the legacy template's placement for odd counts** — the balanced-base scenario model sidesteps the imbalance; no template change needed.

## Consequences

- Any future change to Do Draw's cascade rule automatically changes the referee sheets — that coupling is the point, but it must be respected: change the shared primitive, never one caller.
- Odd winner counts (5, 6, …) may open on a layout the old template never printed; (6 winners, 5 runner-ups) has no legacy-reachable layout at all. The cross-tab consistency suite pins the agreement.
- The sheet's default is the most even split (⌊k/2⌋ runner-up-less winners in the upper half); for k = 1 that is the lower-half draw with the bye at the top seed's partner — identical to the legacy sheet for all power-of-2 winner counts.

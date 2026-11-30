# Progress: bye-variants

Design: docs/plans/2026-11-30-bye-variants/bye-variants-design.md

Branch: 2026-11-30-bye-variants

Setup: n/a

Started: 2026-11-30T12:08:39Z

Last updated: 2026-11-30T12:20:21.055Z

Feature phase: ship-paused

## Requirements
| # | Done | Requirement | Per-req ceremony | Commit |
|---|------|-------------|-----------------|--------|
| 1 | ✅ | Shared release primitive | — | e4512f7 |
| 2 | ✅ | Do Draw delegates to the shared primitive | — | 3d855d3 |
| 3 | ✅ | Scenario builder | — | 054afe3 |
| 4 | ✅ | Default scenario and labels | — | 10dfc2c |
| 5 | ✅ | Draw Positions renders scenarios | — | eeddf4a |
| 6 | ✅ | Cross-tab consistency tests | — | 235e9b1 |

## Execution summary
| R# | Requirement | How it was built | Deviated? | Evidence |
|----|-------------|------------------|-----------|----------|
| 1 | Shared release primitive | New web/src/lib/drawScenarios.ts hosts releaseOppositeHalfSlots: per-half sublists in base-array order, last candidates released first, clamped to capacity, remainder in base order. | — | drawScenarios.test.ts 5/5 green incl. the W=8 4-top release {6,3,7,2} sequence [2,7,3,6]; full suite green apart from the red feature E2E |
| 2 | Do Draw delegates to the shared primitive | deriveActivePositions now counts placed unticked winners per half, calls releaseOppositeHalfSlots, and re-emits released slots in group order so arrays stay byte-identical. Contract test (interleaved halves + unplaced winner) written first; it was green pre-refactor since the behavior is preserved — no red exists for a pure refactor. A released-as-array misuse caught by the suite was fixed within the slice. | — | positions.test.ts 32/32 incl. the new delegation contract; full suite 156 green (feature E2E still red by design) |
| 3 | Scenario builder | buildDrawScenarios loops h over its feasible range (bounded by winner halves) and delegates each scenario to the release primitive; scenarios carry upperCount, round, winners, remaining runnerups, byes. One test expectation hand-slip (forgot slot 2 stays when 15 releases) fixed in the test, not the code. | — | drawScenarios.test.ts 10/10 incl. the partition criterion across (8,7)(8,2)(5,4)(16,12); suite 162 green, only feature E2E red |
| 4 | Default scenario and labels | defaultScenarioIndex picks the scenario closest to h=floor(missing/2); scenarioLabel emits the confirmed wording (single missing: lower/upper half; several: N of k in the upper half). Default-equals-today criterion verified for missing 1..4 with 8 winners as sets. | — | drawScenarios.test.ts 14/14 incl. default-vs-template equality; suite 166 green, feature E2E 3 red |
| 5 | Draw Positions renders scenarios | Draw.svelte computes the balanced base with the same calculateDraws call Do Draw uses, builds scenarios for 0<runnerups<winners, renders a segmented selector (dropdown beyond four) with aria-pressed, and drives the three sections + bracket preview from the selected scenario; R=winners and R=0 keep the legacy path. This requirement's red was the feature E2E itself. | — | Draw.feature.test.ts 5/5 green (selector, switch, 8/6 default, legacy, partition); full suite 169/169; svelte-check clean |
| 6 | Cross-tab consistency tests | consistency.feature.test.ts drives both tabs' real entry points: for six sampled pairs and every feasible h, a fully-seated DrawPrep state is run through deriveActivePositions and its active runner-up/bye sets must equal that h's scenario; the scenario set as a whole must equal the set of Do Draw end-states (no gaps either way), plus a default-scenario legality check. | — | consistency.feature.test.ts 13/13; full suite 182/182 green |

## Deviation records

<!-- One short paragraph per design-decision reversal -->

**Review-driven input guard (hazard P2, parallel review)**: the design's error
handling said out-of-range counts are rejected upstream by `calculateDraws`;
the hazard reviewer showed scenario materialization multiplies memory with
bracket size (a fat-fingered 100000/50000 would allocate ~119 GB where the old
code merely janked), so the scenario path in Draw.svelte now rejects
non-integer counts and winners > 128 through the existing error banner. Legacy
paths (R = winners, R = 0) keep their pre-existing tolerance byte-for-byte, as
R5's AC requires. Rejected alternative: lazy per-selection scenario
computation — a larger refactor of the reviewed API for an input the domain
never produces (no event has > 128 groups; DrawPrep enforces the same bound).

## Code digest

<!-- Written once, after the feature review passes; never back-filled per requirement. -->

### Summary
The 'Draw Positions' tab no longer prints a single fixed bye layout when runner-ups are fewer than winners: it computes every feasible half-distribution of the runner-up-less winners as a scenario and lets the referee switch once the winner draw is known. Both tabs now derive releases through one shared primitive, so sheet numbers are legal Do Draw dropdown numbers by construction, pinned by a permanent consistency suite.

### Flow
- **Spine** — `Draw.svelte calculate() -> [R5] calculateDraws({winners, runnerups: winners}) -> [R3] buildDrawScenarios -> [R4] defaultScenarioIndex -> renderSheet (default scenario) -> Winners/Runner-Ups/Byes sections + SplitDraw preview + noteLines`
- **Branches**
  - `runnerups === winners or runnerups === 0` -> legacy template path, no note — was: always the single count-based template [R5]
  - `scenario path with fractional or >128 counts` -> error banner, no sheet — was: no input validation on this page [R5]
  - `even missing count (>=2)` -> advice line: draw those winners to different halves [R5]
  - `each alternate scenario` -> note line naming only the swapped bye numbers (runner-up slots swap with them) — was: full-scenario selector switching the whole sheet [R5]
  - `group.hasRunnerUp === false && winner placed` -> releases one opposite-half slot per half-count via the shared primitive, re-emitted in group order — was: per-group candidate scan inside deriveActivePositions [R2]
  - `release counts exceed a half's capacity` -> clamped, never null/duplicate slots [R1]
### Gotchas
- Odd winner counts: the old count-based template fired a redraw that scenario releases cannot always reach — (6 winners, 5 runner-ups) is reachable by no scenario and (5,4) opens on a different-but-legal layout than before; sheets change for those counts by design (verified by sketch + consistency suite).
- Order semantics: released slots' array order differs between per-half emission and the group loop; consumers are order-insensitive, and deriveActivePositions deliberately re-emits in group order to keep existing arrays byte-identical.
### Key files
- `web/src/lib/drawScenarios.ts` — shared release primitive, scenario builder, default index, labels
- `web/src/lib/positions.ts` — deriveActivePositions delegating to the primitive (behavior-identical)
- `web/src/pages/Draw.svelte` — scenario selector and per-scenario sheet rendering
- `web/src/lib/consistency.feature.test.ts` — cross-tab consistency gate (both entry points, exhaustive for (16,12))
- `web/src/pages/Draw.feature.test.ts` — feature-acceptance E2E
### Key files
- `web/src/lib/drawScenarios.ts` — shared release primitive, scenario builder, default index, labels
- `web/src/lib/positions.ts` — deriveActivePositions delegating to the primitive (behavior-identical)
- `web/src/pages/Draw.svelte` — scenario selector and per-scenario sheet rendering
- `web/src/lib/consistency.feature.test.ts` — cross-tab consistency gate (both entry points)
- `web/src/pages/Draw.feature.test.ts` — feature-acceptance E2E

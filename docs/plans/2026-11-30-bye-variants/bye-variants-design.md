# Design: Draw Positions scenario sheets (runner-ups < winners)

## At a glance

When the 'Draw Positions' tab is given fewer runner-ups than winners, some groups will have no runner-up, and the legal bye layout depends on which half those groups' winners are drawn to — something no one knows when the sheet is generated. Today the tab prints one fixed layout that can silently mismatch what the 'Do Draw' tab produces, so the position numbers on the sheet stop matching the numbers in Do Draw's dropdowns. This design replaces the single layout with scenario sheets: one per possible half-distribution of the runner-up-less winners, each computed by the same release rule Do Draw uses, from the same balanced base calculation Do Draw uses. Referees pick the scenario once the winner draw tells them which half applies.

**Key decisions**
- Scenario sheets are built from the balanced base (`winners + winners` runner-up slots) via the same `calculateDraws` call Do Draw makes, so sheet numbers always match Do Draw dropdown numbers — this is the feature's core acceptance requirement. `(rejected: keep today's count-based template as one display — sketch shows it produces layouts Do Draw can never reach, e.g. W=8 R=2, so it cannot stay)`
- One shared release primitive serves both tabs; Do Draw's `deriveActivePositions` delegates to it. `(rejected: two parallel implementations plus consistency tests only — the calculation methods must literally be the same code, per the human's requirement; tests alone allow drift)`
- The sheet always shows the most even split (`h = ⌊k/2⌋`), which reproduces today's displayed sheet exactly for power-of-2 winner counts (verified for missing = 1..7 with 8 winners). Every alternate scenario appears only as a differences note — for one missing runner-up the variants swap exactly one bye number and one runner-up number (human amendment at ship checkpoint: show the differing numbers, never switch the whole sheet) — plus an advice line for even missing counts directing the referee to draw those winners to different halves. Odd winner counts can differ from today's template — today's fires the redraw path there, which per-half releases cannot always reach (e.g. 5 winners / 4 runner-ups: today's template equals the h=1 scenario, not the h=0 default; 6 winners / 5 runner-ups is reachable by no scenario) — those counts simply open on the most even split.
- `draw.ts` placement stays untouched — the balanced base sidesteps the odd-count imbalance found in the current template. `(rejected: repositioning extra byes inside getWinnersRunnerupsAndByes — unnecessary under the scenario model and it changes sheets the scenario model replaces anyway)`
- `R = winners` and `R = 0` keep today's exact code path (no selector, no round change).

| R# | Requirement in one line | Risk |
| --- | --- | --- |
| R1 | Shared release primitive returns remaining + released runner-up slots for per-half release counts | low |
| R2 | Do Draw's active-position derivation delegates to the primitive, behavior-identical | low |
| R3 | Scenario builder produces every feasible half-distribution's sheet lists | low |
| R4 | Default scenario is the most even split; labels name the half assumption | low |
| R5 | Draw Positions renders scenario selector + per-scenario sections; legacy paths unchanged | low |
| R6 | Cross-tab consistency tests tie both tabs' real entry points together | low |

## Requirements

### R1: Shared release primitive
`releaseOppositeHalfSlots(baseRunnerups, round, topReleases, bottomReleases)` returns the runner-up slots that remain active and the slots released as byes, releasing from each half's sublist in base-array order (last candidate first, exactly the rule `deriveActivePositions` applies today).

**Acceptance criteria**
- Given a base runner-up list and per-half release counts, When the primitive runs, Then the released set is exactly the last N entries of the top-half sublist and last M entries of the bottom-half sublist (array order), and the remaining list holds every other slot.
- Given release counts that exceed a half's candidate count, When the primitive runs, Then it releases only the available candidates and never returns a null or duplicated slot.
- Given zero releases for a half, When the primitive runs, Then that half's slots are untouched.
- Given the balanced base for 8 winners (runner-up slots `[11,6,14,3,10,7,15,2]`, round 16), When 4 top and 0 bottom releases are requested, Then the released set is `{6,3,7,2}` (release sequence 2,7,3,6 — last candidates first) and the remainder is the four bottom slots `[11,14,10,15]`.

### Checkpoints: none
### Review: skip

### R2: Do Draw delegates to the shared primitive
`deriveActivePositions` in `web/src/lib/positions.ts` counts placed runner-up-less winners per half and produces its active runner-up and bye lists through the R1 primitive. Its exported signature, returned shape, and observable behavior are unchanged — releases within a half commute, so the per-half-count formulation yields exactly the current group-loop result (settled by sketch: `sketch-variants.mjs` v3 — all h-scenarios equal the group-loop end-states).

**Acceptance criteria**
- Given the existing `web/src/lib/positions.test.ts` suite unmodified, When the full suite runs, Then every case passes with the refactored implementation.
- Given a synthetic DrawPrep state with runner-up-less winners seated in upper slots, lower slots, both, and some unplaced, When `deriveActivePositions` runs, Then its runner-up and bye lists equal the primitive's output for the corresponding per-half counts as sets.
- Given runner-up-less winners whose halves interleave across group order (e.g. an upper-half winner before a lower-half winner), When `deriveActivePositions` runs, Then the bye array's order matches today's group-iteration order exactly — the refactored implementation pops the primitive's per-half released sublists in group order rather than emitting per-half sequence.

### Checkpoints: none
### Review: skip

### R3: Scenario builder
`buildDrawScenarios(base, missing)` returns one scenario per feasible value of `h` (runner-up-less winners drawn to the upper half), ascending, each carrying `upperCount` (its h), `round`, the base winners, the remaining runner-up slots, and the byes (base byes plus released slots) computed via the R1 primitive with `topReleases = missing − h`, `bottomReleases = h`. The feasible range is bounded by winner slots per half and per-half release capacity.

**Acceptance criteria**
- Given the balanced base for 8 winners with `missing = 1`, When scenarios are built, Then exactly two scenarios exist with byes `{2}` (h=0) and `{15}` (h=1) and matching runner-up remainders.
- Given the balanced base for 8 winners with `missing = 2`, When scenarios are built, Then three scenarios exist with byes `{2,7}`, `{2,15}`, `{10,15}` for h=0,1,2.
- Given 8 winners with `missing = 6` (more missing groups than winner slots per half), When scenarios are built, Then h is bounded to `{2,3,4}` and every release stays within candidate capacity.
- Given 5 winners with `missing = 1` and `missing = 2` (bracket larger than twice the winners), When scenarios are built, Then the scenarios use the balanced base's round (16) and release from the correct halves per the bounds.
- Given any (winners, runner-ups) pair with `0 < runner-ups < winners`, When scenarios are built, Then each scenario carries `upperCount` (its h) and `round`, its lists partition the round's slots with the winners (no overlap, no gap), and the bye count totals `round − winners − runner-ups` in every scenario.

### Checkpoints: none
### Review: skip

### R4: Default scenario and labels
`defaultScenarioIndex` picks the scenario with `h = ⌊missing/2⌋` clamped into the feasible range; `scenarioLabel` renders the confirmed wording: for one missing runner-up, "Winner without runner-up drawn to the lower/upper half"; for several, "N of k winners without runner-up in the upper half".

**Acceptance criteria**
- Given missing = 1..6 with 8 winners, When the default index is resolved, Then the selected h equals `⌊missing/2⌋` clamped into the feasible range, and for missing = 1..4 the selected scenario's lists equal — as sets (ascending-sorted for display) — the sheet the current count-based template prints today.
- Given a scenario with h = 0 and missing = 1, When labeled, Then the label reads "Winner without runner-up drawn to the lower half"; given h = 2 and missing = 4, it reads "2 of 4 winners without runner-up in the upper half".

### Checkpoints: none
### Review: skip

### R5: Draw Positions renders the default sheet with a differences note
In `web/src/pages/Draw.svelte`, for `0 < runner-ups < winners`, the tab calculates the balanced base with the same `calculateDraws({ winners, runnerups: winners })` call Do Draw uses, builds the scenarios, renders the **default (most even) scenario** as the sheet — Winners / Runner-Ups / Byes sections and the bracket preview — and shows a differences note in place of any selector: one line per alternate scenario naming only the bye numbers that replace the default's (the runner-up slots swap with them), plus an advice line when the missing count is even ("draw the winners without a runner-up to different halves"). For `runner-ups = winners` or `runner-ups = 0` the page behaves exactly as today.

**Acceptance criteria**
- Given winners = 8 and runner-ups = 7, When the calculation runs, Then the Byes section shows position 2 and the Runner-Ups section omits it, the bracket preview marks position 2 as the bye, and the differences note reads "Winner without runner-up drawn to the upper half: bye 15 replaces 2".
- Given winners = 8 and runner-ups = 6 (even missing count), When the calculation runs, Then the Byes section shows the default `[2, 15]` and the note carries the advice to draw the 2 winners without a runner-up to different halves plus one swap line per alternate scenario ("bye 7 replaces 15" and "bye 10 replaces 2").
- Given an odd missing count (winners = 8, runner-ups = 3), When the calculation runs, Then the note lists one swap line per alternate scenario and carries no even-split advice line.
- Given runner-ups equal to winners or zero, When the calculation runs, Then no note renders and the section content matches the pre-change rendering for the same inputs.
- Given the page at mobile width, When the note renders, Then it stays within the existing single-column layout without horizontal overflow.

### Checkpoints: none
### Review: skip

### R6: Cross-tab consistency tests
Consistency between the tabs is a permanent, mandatory test suite: for sampled (winners, runner-ups) pairs — power-of-2 and odd winner counts — and every feasible h, a synthetic DrawPrep state with `missing` runner-up-less groups seated to match h is run through `deriveActivePositions`, and its active runner-up and bye sets must equal the scenario lists from `buildDrawScenarios`. Conversely every scenario must be reachable by some Do Draw seating.

**Acceptance criteria**
- Given sampled pairs including (8,7), (8,6), (8,2), (5,4), (5,3), (16,12), When the consistency suite runs for every feasible h of each pair, Then `deriveActivePositions` outputs equal the corresponding scenario's lists exactly.
- Given any sampled pair, When its scenario list is compared against Do Draw end-states swept over all feasible **fully-seated** seatings (every group's winner placed — the referee workflow's precondition; partial states with an unplaced runner-up-less winner are out of scope), Then no scenario is unreachable and no Do Draw end-state is missing from the scenario list.

### Checkpoints: none
### Review: skip

## Approaches considered

- **Scenario sheets from the balanced base with a shared release primitive (chosen)** — the sheet enumerates every legal outcome because the deciding fact (winner's half) is unknown at generation time, and one primitive powers both tabs so they cannot drift.
- **Fixed seed-priority template plus a required-half note** — rejected: the sheet is generated before the winner draw, so a note constrains a draw that has already been free; worse, the count-based template produces layouts Do Draw can never reach (settled by sketch: the 6-winners/4-runner-ups template releases base slots `{11,6}`, reachable by no scenario's per-half releases `{6,3}`/`{3,14}`/`{11,14}`), so numbers would still mismatch dropdowns.
- **Two parallel implementations kept consistent by tests alone** — rejected by the human's requirement that the same calculation method be used; tests guard drift but shared code eliminates it.
- **Fixing `draw.ts` placement for odd counts (equal-split violations like 5 winners/4 runner-ups)** — rejected: under the scenario model the balanced base is always compliant, so no template fix is needed; the legacy paths (`R = winners`, `R = 0`) are untouched.

## Architecture

`draw.ts` stays untouched and continues to produce the balanced base. New `web/src/lib/drawScenarios.ts` hosts the shared release primitive (R1), the scenario builder (R3), and the default/label helpers (R4) — pure functions, no Svelte or DrawPrep types. `positions.ts` imports the primitive and slims `deriveActivePositions` to counting plus one primitive call (R2). `Draw.svelte` gains the scenario selection state and per-scenario rendering (R5). Do Draw's pages and the cascade confirm flow are untouched.

## Components

- `drawScenarios.ts`: `releaseOppositeHalfSlots`, `buildDrawScenarios`, `defaultScenarioIndex`, `scenarioLabel`, `DrawScenario` interface.
- `positions.ts`: `deriveActivePositions` refactored to delegate; all other exports unchanged.
- `Draw.svelte`: scenario list derivation from the balanced base, selector UI, and selected-scenario rendering for the three sections and `SplitDraw`.

## Data flow

Counts entered → `calculateDraws({ winners, runnerups: winners })` (same call as Do Draw's `computeDrawData`) → balanced base lists → `buildDrawScenarios(base, winners − runnerups)` → scenarios + default index → selected scenario drives Winners (constant), Runner-Ups, Byes sections and the bracket preview. Do Draw keeps its existing flow; both tabs now share the primitive so active runner-up/bye sets agree by construction, and R6 pins that agreement in tests.

## Error handling

- The primitive clamps per-half release counts to candidate capacity; scenarios never contain null or duplicated slots.
- Out-of-range runner-up counts (`> winners`, negative) stay rejected upstream by `calculateDraws`.
- Selector selection is clamped when scenario count changes (e.g. after editing counts), so a stale index cannot render a missing scenario.

## Feature acceptance

- Given a referee opens 'Draw Positions' with 8 winners and 7 runner-ups, When the calculation completes, Then two scenario options render ("…lower half" selected by default showing the bye at position 2, "…upper half" showing position 15), and entering the same event in 'Do Draw' with one group's runner-up unticked shows dropdown numbers matching the selected scenario's runner-up list exactly.
- Given the referee switches the selected scenario after seating the runner-up-less group's winner, When the winner's half is known, Then the Runner-Ups and Byes sections and the bracket preview all re-render to the scenario matching that half, with every position number a legal choice in Do Draw's dropdowns.
- Given counts where runner-ups equal winners or are zero, When the calculation runs, Then the sheet is byte-for-byte the layout produced before this change.
- Given the full existing suite plus the new unit, consistency, and component tests, When everything runs, Then all pass, including the untouched DrawPrep suite proving the R2 refactor changed no behavior.

### Feature review: parallel

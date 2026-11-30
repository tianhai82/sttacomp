# Review packet: 2026-11-30-bye-variants — feature review

Base: 6f91451f4ce9e9c1d075f5df3ecc6aea054e51e0

Head: 4832601dff5ba2318187459274d75e2d0b2fbc64

## Commits

4832601 review: drop dead void-round statement; cover the >4-scenario dropdown
966dbdc test: feature-acceptance E2E for Draw Positions scenario sheets
235e9b1 test: cross-tab consistency between Draw Positions scenarios and Do Draw cascade
eeddf4a feat: scenario selector and per-scenario sheets on Draw Positions
10dfc2c feat: default scenario (most even split) and referee-facing labels
054afe3 feat: scenario builder over balanced base releases
3d855d3 refactor: deriveActivePositions delegates to the shared release primitive
e4512f7 feat: shared opposite-half runner-up release primitive

## Changed files

 web/src/lib/consistency.feature.test.ts |  99 ++++++++++++++++++
 web/src/lib/drawScenarios.test.ts       | 147 +++++++++++++++++++++++++++
 web/src/lib/drawScenarios.ts            | 126 +++++++++++++++++++++++
 web/src/lib/positions.test.ts           |  33 ++++++
 web/src/lib/positions.ts                |  53 ++++++----
 web/src/pages/Draw.feature.test.ts      | 171 ++++++++++++++++++++++++++++++++
 web/src/pages/Draw.svelte               | 106 ++++++++++++++++----
 7 files changed, 693 insertions(+), 42 deletions(-)

## Acceptance criteria (verbatim from the design doc)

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

### R5: Draw Positions renders scenarios
In `web/src/pages/Draw.svelte`, for `0 < runner-ups < winners`, the tab calculates the balanced base with the same `calculateDraws({ winners, runnerups: winners })` call Do Draw uses, builds the scenarios, shows the scenario selector (segmented buttons, compact dropdown when more than four), and renders the Winners / Runner-Ups / Byes sections and the bracket preview from the selected scenario. For `runner-ups = winners` or `runner-ups = 0` the page behaves exactly as today.

**Acceptance criteria**
- Given winners = 8 and runner-ups = 7, When the calculation runs, Then the selector shows two labeled options with the lower-half scenario selected by default, the Byes section shows position 2, and the Runner-Ups section omits it.
- Given the same calculation with the upper-half scenario selected, When the selection changes, Then the Byes section shows position 15 (in place of the lower-half scenario's position 2), the Runner-Ups section omits 15, and the bracket preview re-renders with the selected scenario's slots.
- Given winners = 8 and runner-ups = 6, When the calculation runs, Then three selector options render with the h=1 (most even) scenario selected and its lists shown.
- Given runner-ups equal to winners or zero, When the calculation runs, Then no selector renders and the section content matches the pre-change rendering for the same inputs.
- Given the page at mobile width, When scenarios render, Then the selector wraps within the existing single-column layout without horizontal overflow.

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


## Feature acceptance (verbatim)

## Feature acceptance

- Given a referee opens 'Draw Positions' with 8 winners and 7 runner-ups, When the calculation completes, Then two scenario options render ("…lower half" selected by default showing the bye at position 2, "…upper half" showing position 15), and entering the same event in 'Do Draw' with one group's runner-up unticked shows dropdown numbers matching the selected scenario's runner-up list exactly.
- Given the referee switches the selected scenario after seating the runner-up-less group's winner, When the winner's half is known, Then the Runner-Ups and Byes sections and the bracket preview all re-render to the scenario matching that half, with every position number a legal choice in Do Draw's dropdowns.
- Given counts where runner-ups equal winners or are zero, When the calculation runs, Then the sheet is byte-for-byte the layout produced before this change.
- Given the full existing suite plus the new unit, consistency, and component tests, When everything runs, Then all pass, including the untouched DrawPrep suite proving the R2 refactor changed no behavior.


## Production-risk notes (verbatim, if any)


## Repo Rules Digest

### Lessons Learned

- `$derived` and `$derived.by` must be used as variable declaration initializers (`let x = $derived(...)`), not as separate assignments. Svelte 5 will fail to build otherwise.
- Svelte 5 children/snippets must be rendered with `{@render children?.()}`, not `{children}`. The optional chaining handles cases where children is not passed.
- When upgrading Svelte 3→5, uninstalling a dependency (like svetamat) before removing its imports will break the build. Either remove imports first, or combine both in one commit.
- `svelte:component` is deprecated in Svelte 5 runes mode — use conditional `{#if}` blocks with direct component tags instead.
- Svelte 5 resolves to `index-server.js` (SSR) in non-browser environments. For component tests with `@testing-library/svelte`, add `resolve: { conditions: ['browser'] }` to `vite.config.js`.
- `@testing-library/svelte` with happy-dom doesn't auto-cleanup between tests. Add `afterEach(cleanup)` to each test file.
- Always verify migration edits actually saved by grepping for old patterns afterward — the edit tool can silently fail if oldText doesn't match exactly.
- Svelte 5 does not support event modifiers like `onclick|stopPropagation`. Use `onclick={(e) => { e.stopPropagation(); handler(); }}` instead.
- Explicitly save state before clearing it when navigating away (e.g. `state = null` then `push()`). `onDestroy` won't fire in time if state is already nulled — the save will be skipped.
- happy-dom does not flip a checkbox on a fired click — set `box.checked` to the post-click value before firing the change event, or the handler reads the wrong state.
- happy-dom does forward clicks on a label's contents to its input — clicking the words inside a label exercises the native label→input path in component tests.
- Anchor component-test DOM lookups structurally (`closest` to a stable class) rather than walking to `parentElement` — a wrapper added around a heading silently changes what the walk returns.
- Svelte 5 `$props.id()` must sit in its own declaration (`const uid = $props.id();`) — embedding it in a template literal or expression fails with a placement error.
- Import `cleanup` from `@testing-library/svelte`, never from `vitest` (vitest has no such export); and call `rerender({...})` — the `rerender({ props: {...} })` form is deprecated.
- When a page persists via a debounced autosave or on unmount, assert persisted state only after `cleanup()` — a read right after the action races the save.
- Date-boundary tests: don't compute `Date.now() - X` in the fixture and compare against a fresh cutoff inside the unit under test — the real clock ticks between the two and flips the boundary. Freeze time or derive both sides from one timestamp.
## Diff

diff --git a/web/src/lib/consistency.feature.test.ts b/web/src/lib/consistency.feature.test.ts
new file mode 100644
index 0000000..94292f1
--- /dev/null
+++ b/web/src/lib/consistency.feature.test.ts
@@ -0,0 +1,99 @@
+// web/src/lib/consistency.feature.test.ts
+// Cross-tab consistency: the 'Draw Positions' scenario sheets and the 'Do Draw'
+// cascade (deriveActivePositions) must agree for every fully-seated draw —
+// sheet numbers are only trustworthy if they are legal Do Draw dropdown numbers.
+import { describe, it, expect } from "vitest";
+import { calculateDraws } from "./calculateDraw";
+import { buildDrawScenarios, defaultScenarioIndex } from "./drawScenarios";
+import { deriveActivePositions } from "./positions";
+import type { DrawPrepState } from "./types";
+
+const PAIRS = [
+  [8, 7],
+  [8, 6],
+  [8, 2],
+  [5, 4],
+  [5, 3],
+  [16, 12],
+] as const;
+
+async function balancedBase(winners: number) {
+  const data = await calculateDraws({ winners, runnerups: winners });
+  return { winners: data.winners, runnerups: data.runnerups, byes: data.byes, round: data.rounds };
+}
+
+// A fully-seated Do Draw state: k runner-up-less groups seated so that h of
+// them occupy upper-half winner slots (any seats within a half give the same
+// end state — releases commute per half). Ticked groups fill the rest.
+function seatedState(base: Awaited<ReturnType<typeof balancedBase>>, missing: number, h: number): DrawPrepState {
+  const half = base.round / 2;
+  const topSlots = base.winners.filter((p) => p <= half);
+  const bottomSlots = base.winners.filter((p) => p > half);
+  const unticked = new Set([...topSlots.slice(0, h), ...bottomSlots.slice(0, missing - h)]);
+  const groups = base.winners.map((pos) => ({
+    winner: { na: "", name: "", position: pos },
+    hasRunnerUp: !unticked.has(pos),
+    runnerUp: null,
+  }));
+  return {
+    id: "consistency",
+    createdAt: Date.now(),
+    numGroups: groups.length,
+    groups,
+    eventName: "",
+    round: base.round,
+    baseWinnerPositions: base.winners,
+    baseRunnerUpPositions: base.runnerups,
+    baseByePositions: base.byes,
+  };
+}
+
+const asSet = (xs: number[]) => new Set(xs);
+
+describe("Draw Positions scenarios match the Do Draw cascade", () => {
+  for (const [winners, runnerups] of PAIRS) {
+    it(`(${winners},${runnerups}): every scenario equals deriveActivePositions for its seating`, async () => {
+      const base = await balancedBase(winners);
+      const missing = winners - runnerups;
+      const scenarios = buildDrawScenarios(base, missing);
+      for (const scenario of scenarios) {
+        const active = deriveActivePositions(seatedState(base, missing, scenario.upperCount));
+        expect(asSet(active.runnerups)).toEqual(asSet(scenario.runnerups));
+        expect(asSet(active.byes)).toEqual(asSet(scenario.byes));
+      }
+    });
+
+    it(`(${winners},${runnerups}): scenarios and Do Draw end-states are the same set, no gaps either way`, async () => {
+      const base = await balancedBase(winners);
+      const missing = winners - runnerups;
+      const scenarios = buildDrawScenarios(base, missing);
+      const half = base.round / 2;
+      const topSlots = base.winners.filter((p) => p <= half).length;
+      const bottomSlots = base.winners.length - topSlots;
+      const hLo = Math.max(0, missing - bottomSlots);
+      const hHi = Math.min(missing, topSlots);
+      const doDrawStates = new Set<string>();
+      for (let h = hLo; h <= hHi; h++) {
+        const active = deriveActivePositions(seatedState(base, missing, h));
+        doDrawStates.add(`${[...active.runnerups].sort((a, b) => a - b).join(",")}|${[...active.byes].sort((a, b) => a - b).join(",")}`);
+      }
+      const scenarioStates = new Set(
+        scenarios.map(
+          (s) => `${[...s.runnerups].sort((a, b) => a - b).join(",")}|${[...s.byes].sort((a, b) => a - b).join(",")}`
+        )
+      );
+      expect(scenarioStates).toEqual(doDrawStates);
+    });
+  }
+
+  it("the default scenario is a legal Do Draw state for every sampled pair", async () => {
+    for (const [winners, runnerups] of PAIRS) {
+      const base = await balancedBase(winners);
+      const missing = winners - runnerups;
+      const scenarios = buildDrawScenarios(base, missing);
+      const chosen = scenarios[defaultScenarioIndex(scenarios, missing)];
+      const active = deriveActivePositions(seatedState(base, missing, chosen.upperCount));
+      expect(asSet(active.byes)).toEqual(asSet(chosen.byes));
+    }
+  });
+});
diff --git a/web/src/lib/drawScenarios.test.ts b/web/src/lib/drawScenarios.test.ts
new file mode 100644
index 0000000..cb8b563
--- /dev/null
+++ b/web/src/lib/drawScenarios.test.ts
@@ -0,0 +1,147 @@
+import { describe, it, expect } from "vitest";
+import {
+  releaseOppositeHalfSlots,
+  buildDrawScenarios,
+  defaultScenarioIndex,
+  scenarioLabel,
+} from "./drawScenarios";
+import { calculateDraws } from "./calculateDraw";
+
+// Balanced base for 8 winners (winners + winners runner-up slots, round 16)
+const BASE_8 = [11, 6, 14, 3, 10, 7, 15, 2];
+const ROUND_16 = 16;
+
+describe("releaseOppositeHalfSlots", () => {
+  it("releases the last candidates of each half's sublist in base-array order", () => {
+    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 4, 0);
+    // top sublist in base order: [6, 3, 7, 2] — release sequence 2, 7, 3, 6
+    expect(result.releasedTop).toEqual([2, 7, 3, 6]);
+    expect(result.releasedBottom).toEqual([]);
+    expect(result.released).toEqual([2, 7, 3, 6]);
+    expect(result.runnerups).toEqual([11, 14, 10, 15]);
+  });
+
+  it("releases from both halves independently", () => {
+    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 1, 2);
+    expect(result.releasedTop).toEqual([2]);
+    expect(result.releasedBottom).toEqual([15, 10]);
+    expect(result.released).toEqual([2, 15, 10]);
+    expect([...result.runnerups].sort((a, b) => a - b)).toEqual([3, 6, 7, 11, 14]);
+  });
+
+  it("never releases more than a half holds", () => {
+    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 99, 0);
+    expect(new Set(result.released)).toEqual(new Set([6, 3, 7, 2]));
+    expect(result.released).toHaveLength(4);
+    expect(result.runnerups).toHaveLength(4);
+  });
+
+  it("leaves a half untouched at zero releases", () => {
+    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 0, 0);
+    expect(result.released).toEqual([]);
+    expect(result.runnerups).toEqual(BASE_8);
+  });
+
+  it("handles a base list from an odd bracket (5 winners, round 16)", () => {
+    const base5 = [5, 13, 4, 6, 14];
+    const result = releaseOppositeHalfSlots(base5, 16, 1, 0);
+    expect(result.releasedTop).toEqual([6]);
+    expect(result.runnerups).toEqual([5, 13, 4, 14]);
+  });
+});
+
+// Scenario builder ----------------------------------------------------------
+
+async function balancedBase(winners: number) {
+  const data = await calculateDraws({ winners, runnerups: winners });
+  return { winners: data.winners, runnerups: data.runnerups, byes: data.byes, round: data.rounds };
+}
+
+describe("buildDrawScenarios", () => {
+  it("8 winners, missing 1: two scenarios with byes {2} and {15}", async () => {
+    const scenarios = buildDrawScenarios(await balancedBase(8), 1);
+    expect(scenarios.map((s) => s.upperCount)).toEqual([0, 1]);
+    expect(new Set(scenarios[0].byes)).toEqual(new Set([2]));
+    expect(new Set(scenarios[0].runnerups)).toEqual(new Set([11, 6, 14, 3, 10, 15, 7]));
+    expect(new Set(scenarios[1].byes)).toEqual(new Set([15]));
+    expect(new Set(scenarios[1].runnerups)).toEqual(new Set([11, 6, 14, 3, 10, 7, 2]));
+  });
+
+  it("8 winners, missing 2: three scenarios with byes {2,7}, {2,15}, {10,15}", async () => {
+    const scenarios = buildDrawScenarios(await balancedBase(8), 2);
+    expect(scenarios.map((s) => s.upperCount)).toEqual([0, 1, 2]);
+    expect(new Set(scenarios[0].byes)).toEqual(new Set([2, 7]));
+    expect(new Set(scenarios[1].byes)).toEqual(new Set([2, 15]));
+    expect(new Set(scenarios[2].byes)).toEqual(new Set([10, 15]));
+  });
+
+  it("8 winners, missing 6: h bounded to the feasible winner halves {2,3,4}", async () => {
+    const scenarios = buildDrawScenarios(await balancedBase(8), 6);
+    expect(scenarios.map((s) => s.upperCount)).toEqual([2, 3, 4]);
+    for (const s of scenarios) expect(s.byes).toHaveLength(6);
+  });
+
+  it("5 winners (bracket larger than twice the winners): missing 1 and 2 stay on the balanced round", async () => {
+    const base = await balancedBase(5);
+    expect(base.round).toBe(16);
+    expect(buildDrawScenarios(base, 1).map((s) => s.upperCount)).toEqual([0, 1]);
+    expect(buildDrawScenarios(base, 2).map((s) => s.upperCount)).toEqual([0, 1, 2]);
+  });
+
+  it("every scenario carries h and round, and its lists partition the round with the winners", async () => {
+    for (const [w, r] of [[8, 7], [8, 2], [5, 4], [16, 12]] as const) {
+      const base = await balancedBase(w);
+      for (const s of buildDrawScenarios(base, w - r)) {
+        expect(s.round).toBe(base.round);
+        const all = [...s.winners, ...s.runnerups, ...s.byes];
+        expect(new Set(all).size).toBe(base.round);
+        expect(s.byes).toHaveLength(base.round - w - r);
+      }
+    }
+  });
+});
+
+// Default selection and labels ----------------------------------------------
+
+describe("defaultScenarioIndex", () => {
+  it("picks the most even split (⌊missing/2⌋ clamped) for 8 winners", async () => {
+    const base = await balancedBase(8);
+    for (let missing = 1; missing <= 6; missing++) {
+      const scenarios = buildDrawScenarios(base, missing);
+      const h = scenarios[defaultScenarioIndex(scenarios, missing)].upperCount;
+      const hLo = Math.max(0, missing - 4);
+      const hHi = Math.min(missing, 4);
+      expect(h).toBe(Math.min(Math.max(Math.floor(missing / 2), hLo), hHi));
+    }
+  });
+
+  it("for missing 1..4 with 8 winners the default scenario equals today's count-based template (as sets)", async () => {
+    for (let missing = 1; missing <= 4; missing++) {
+      const base = await balancedBase(8);
+      const scenarios = buildDrawScenarios(base, missing);
+      const chosen = scenarios[defaultScenarioIndex(scenarios, missing)];
+      const today = await calculateDraws({ winners: 8, runnerups: 8 - missing });
+      expect(new Set(chosen.byes)).toEqual(new Set(today.byes));
+      expect(new Set(chosen.runnerups)).toEqual(new Set(today.runnerups));
+    }
+  });
+});
+
+describe("scenarioLabel", () => {
+  it("names the half for a single missing runner-up", () => {
+    const scenarios = buildDrawScenarios(
+      { winners: [1, 16, 9, 8, 12, 5, 13, 4], runnerups: [11, 6, 14, 3, 10, 7, 15, 2], byes: [], round: 16 },
+      1
+    );
+    expect(scenarioLabel(scenarios[0], 1)).toBe("Winner without runner-up drawn to the lower half");
+    expect(scenarioLabel(scenarios[1], 1)).toBe("Winner without runner-up drawn to the upper half");
+  });
+
+  it("counts the upper-half winners for several missing runner-ups", () => {
+    const scenarios = buildDrawScenarios(
+      { winners: [1, 16, 9, 8, 12, 5, 13, 4], runnerups: [11, 6, 14, 3, 10, 7, 15, 2], byes: [], round: 16 },
+      4
+    );
+    expect(scenarioLabel(scenarios[2], 4)).toBe("2 of 4 winners without runner-up in the upper half");
+  });
+});
diff --git a/web/src/lib/drawScenarios.ts b/web/src/lib/drawScenarios.ts
new file mode 100644
index 0000000..fcb84c6
--- /dev/null
+++ b/web/src/lib/drawScenarios.ts
@@ -0,0 +1,126 @@
+// web/src/lib/drawScenarios.ts
+// Shared release rule for the knockout draw's runner-up slots: a group without
+// a runner-up releases one opposite-half slot as a bye, taking the last
+// remaining candidate of that half's sublist (base-array order) first.
+// Both the 'Do Draw' tab (via positions.ts) and the 'Draw Positions' tab
+// (scenarios) compute through this primitive so their numbers cannot drift.
+
+export interface ReleaseResult {
+  /** Remaining active runner-up slots, in base-array order. */
+  runnerups: number[];
+  /** Released slots from the top half, in release sequence (last candidate first). */
+  releasedTop: number[];
+  /** Released slots from the bottom half, in release sequence. */
+  releasedBottom: number[];
+  /** All released slots: top sequence followed by bottom sequence. */
+  released: number[];
+}
+
+function releaseFromHalf(sublist: number[], count: number): { released: number[]; kept: Set<number> } {
+  const released: number[] = [];
+  const kept = new Set<number>(sublist);
+  const n = Math.min(count, sublist.length);
+  for (let i = 0; i < n; i++) {
+    const slot = sublist[sublist.length - 1 - i];
+    released.push(slot);
+    kept.delete(slot);
+  }
+  return { released, kept };
+}
+
+/**
+ * Releases per-half counts of runner-up slots as byes, taking the last
+ * remaining candidate of each half's sublist in base-array order first.
+ * Release counts are clamped to what each half holds; slots never duplicate.
+ */
+export function releaseOppositeHalfSlots(
+  baseRunnerups: number[],
+  round: number,
+  topReleases: number,
+  bottomReleases: number
+): ReleaseResult {
+  const top = baseRunnerups.filter((p) => p <= round / 2);
+  const bottom = baseRunnerups.filter((p) => p > round / 2);
+  const topResult = releaseFromHalf(top, topReleases);
+  const bottomResult = releaseFromHalf(bottom, bottomReleases);
+  const kept = new Set([...topResult.kept, ...bottomResult.kept]);
+  return {
+    runnerups: baseRunnerups.filter((p) => kept.has(p)),
+    releasedTop: topResult.released,
+    releasedBottom: bottomResult.released,
+    released: [...topResult.released, ...bottomResult.released],
+  };
+}
+
+// Scenario sheets ------------------------------------------------------------
+
+export interface ScenarioBase {
+  winners: number[];
+  runnerups: number[];
+  byes: number[];
+  round: number;
+}
+
+export interface DrawScenario {
+  /** Runner-up-less winners drawn to the upper half in this scenario (h). */
+  upperCount: number;
+  round: number;
+  /** Winner slots — identical across scenarios. */
+  winners: number[];
+  /** Runner-up slots that stay drawable in this scenario, in base-array order. */
+  runnerups: number[];
+  /** Base byes plus the released runner-up slots, in base order. */
+  byes: number[];
+}
+
+/**
+ * One scenario per feasible half-distribution of the runner-up-less winners:
+ * h of them in the upper half means h releases from the bottom runner-up
+ * sublist and missing−h from the top sublist. The feasible range is bounded by
+ * the winner slots each half holds, so every scenario is a legal draw.
+ */
+export function buildDrawScenarios(base: ScenarioBase, missing: number): DrawScenario[] {
+  const half = base.round / 2;
+  const topWinners = base.winners.filter((p) => p <= half).length;
+  const bottomWinners = base.winners.length - topWinners;
+  const hLo = Math.max(0, missing - bottomWinners);
+  const hHi = Math.min(missing, topWinners);
+  const scenarios: DrawScenario[] = [];
+  for (let h = hLo; h <= hHi; h++) {
+    const result = releaseOppositeHalfSlots(base.runnerups, base.round, missing - h, h);
+    scenarios.push({
+      upperCount: h,
+      round: base.round,
+      winners: [...base.winners],
+      runnerups: result.runnerups,
+      byes: [...base.byes, ...result.released],
+    });
+  }
+  return scenarios;
+}
+
+/**
+ * Index of the scenario a referee sees first: the most even split of the
+ * runner-up-less winners across halves. For power-of-2 winner counts this is
+ * exactly the sheet the old count-based template printed.
+ */
+export function defaultScenarioIndex(scenarios: DrawScenario[], missing: number): number {
+  const target = Math.floor(missing / 2);
+  let best = 0;
+  for (let i = 1; i < scenarios.length; i++) {
+    if (Math.abs(scenarios[i].upperCount - target) < Math.abs(scenarios[best].upperCount - target)) {
+      best = i;
+    }
+  }
+  return best;
+}
+
+/** Referee-facing wording for a scenario selector option. */
+export function scenarioLabel(scenario: DrawScenario, missing: number): string {
+  if (missing <= 1) {
+    return scenario.upperCount === 0
+      ? "Winner without runner-up drawn to the lower half"
+      : "Winner without runner-up drawn to the upper half";
+  }
+  return `${scenario.upperCount} of ${missing} winners without runner-up in the upper half`;
+}
diff --git a/web/src/lib/positions.test.ts b/web/src/lib/positions.test.ts
index 25ce16c..10f725b 100644
--- a/web/src/lib/positions.test.ts
+++ b/web/src/lib/positions.test.ts
@@ -9,6 +9,7 @@ import {
   clearInvalidRunnerUps,
   untickEffect,
 } from "./positions";
+import { releaseOppositeHalfSlots } from "./drawScenarios";
 import type { Group, DrawPrepState } from "./types";
 
 function makeGroup(overrides?: Partial<Group>): Group {
@@ -34,6 +35,38 @@ function makeState(groups: Group[], round = 8): DrawPrepState {
   };
 }
 
+describe("deriveActivePositions delegation contract", () => {
+  const base16 = {
+    ...makeState([]),
+    round: 16,
+    baseWinnerPositions: [1, 16, 9, 8, 12, 5, 13, 4],
+    baseRunnerUpPositions: [11, 6, 14, 3, 10, 7, 15, 2],
+    baseByePositions: [] as number[],
+  };
+  const at = (position: number | null) => ({ winner: { na: "", name: "", position }, hasRunnerUp: false });
+
+  it("keeps group-iteration bye order even when halves interleave", () => {
+    const state = {
+      ...base16,
+      groups: [makeGroup(at(1)), makeGroup(at(16))], // top winner first, bottom winner second
+    };
+    const result = deriveActivePositions(state);
+    expect(result.byes).toEqual([15, 2]); // group order, not the primitive's per-half order [2, 15]
+    expect([...result.runnerups].sort((a, b) => a - b)).toEqual([3, 6, 7, 10, 11, 14]);
+  });
+
+  it("matches the shared primitive's released set, skipping unplaced winners", () => {
+    const state = {
+      ...base16,
+      groups: [makeGroup(at(16)), makeGroup(at(null)), makeGroup(at(8))],
+    };
+    const result = deriveActivePositions(state);
+    const primitive = releaseOppositeHalfSlots(base16.baseRunnerUpPositions, 16, 1, 1);
+    expect(new Set(result.byes)).toEqual(new Set(primitive.released));
+    expect(new Set(result.runnerups)).toEqual(new Set(primitive.runnerups));
+  });
+});
+
 describe("deriveActivePositions", () => {
   it("returns base positions when no groups are missing runner-ups", () => {
     const groups = [
diff --git a/web/src/lib/positions.ts b/web/src/lib/positions.ts
index bca28a5..bad287a 100644
--- a/web/src/lib/positions.ts
+++ b/web/src/lib/positions.ts
@@ -1,5 +1,6 @@
 // web/src/lib/positions.ts
 import type { Group, DrawPrepState } from "./types";
+import { releaseOppositeHalfSlots } from "./drawScenarios";
 
 export interface ActivePositions {
   winners: number[];
@@ -11,35 +12,45 @@ export interface ActivePositions {
  * Derives active (effective) positions from a DrawPrepState.
  *
  * For each group where hasRunnerUp === false AND winner.position !== null,
- * the highest-index runner-up in the opposite half is removed from runner-ups
+ * the last remaining runner-up in the opposite half is removed from runner-ups
  * and added to byes. Groups are processed in order.
+ *
+ * The release counts are computed per half and delegated to the shared
+ * primitive in drawScenarios.ts (the same rule the 'Draw Positions' tab's
+ * scenarios use); the released slots are then re-emitted in group order so
+ * the resulting arrays are byte-identical to the previous group-loop.
  */
 export function deriveActivePositions(state: DrawPrepState): ActivePositions {
-  const runnerups = [...state.baseRunnerUpPositions];
-  const byes = [...state.baseByePositions];
-  const removed = new Set<number>();
-
-  for (const group of state.groups) {
-    if (group.hasRunnerUp || group.winner.position === null) continue;
-
-    const winnerPos = group.winner.position;
-
-    // Find runner-up candidates in the opposite half, excluding already removed
-    const candidates = runnerups.filter(
-      (p) => !removed.has(p) && isInOppositeHalf(p, winnerPos, state.round)
-    );
-
-    if (candidates.length === 0) continue;
+  const placedUnticked = state.groups.filter(
+    (group) => !group.hasRunnerUp && group.winner.position !== null
+  );
+  // A winner in the bottom half releases from the top sublist, and vice versa
+  const topReleases = placedUnticked.filter((g) => g.winner.position! > state.round / 2).length;
+  const bottomReleases = placedUnticked.length - topReleases;
+  const { releasedTop, releasedBottom, released: releasedList } = releaseOppositeHalfSlots(
+    state.baseRunnerUpPositions,
+    state.round,
+    topReleases,
+    bottomReleases
+  );
+  const released = new Set(releasedList);
 
-    // Remove the highest-index candidate (last in original API order)
-    const toRemove = candidates[candidates.length - 1];
-    removed.add(toRemove);
-    byes.push(toRemove);
+  const byes = [...state.baseByePositions];
+  let topIndex = 0;
+  let bottomIndex = 0;
+  for (const group of placedUnticked) {
+    const winnerPos = group.winner.position!;
+    if (winnerPos > state.round / 2) {
+      // Releases from the top half: take the next slot in its release sequence
+      if (topIndex < releasedTop.length) byes.push(releasedTop[topIndex++]);
+    } else {
+      if (bottomIndex < releasedBottom.length) byes.push(releasedBottom[bottomIndex++]);
+    }
   }
 
   return {
     winners: [...state.baseWinnerPositions],
-    runnerups: runnerups.filter((p) => !removed.has(p)),
+    runnerups: state.baseRunnerUpPositions.filter((p) => !released.has(p)),
     byes,
   };
 }
diff --git a/web/src/pages/Draw.feature.test.ts b/web/src/pages/Draw.feature.test.ts
new file mode 100644
index 0000000..ecf1fba
--- /dev/null
+++ b/web/src/pages/Draw.feature.test.ts
@@ -0,0 +1,171 @@
+import "@testing-library/jest-dom/vitest";
+import { describe, it, expect, afterEach } from "vitest";
+import { render, fireEvent, cleanup, screen } from "@testing-library/svelte";
+import Draw from "./Draw.svelte";
+import { calculateDraws } from "../lib/calculateDraw";
+import { deriveActivePositions } from "../lib/positions";
+import type { DrawPrepState } from "../lib/types";
+
+afterEach(cleanup);
+
+// Reader shims over the static sheet layout --------------------------------
+
+async function calculateSheet(winners: string, runnerups: string) {
+  render(Draw, {});
+  fireEvent.input(screen.getByLabelText("Total no. of winners"), {
+    target: { value: winners },
+  });
+  fireEvent.input(screen.getByLabelText("Total no. of runner-ups"), {
+    target: { value: runnerups },
+  });
+  fireEvent.click(screen.getByRole("button", { name: "Calculate" }));
+  await screen.findByText("Byes' Positions");
+}
+
+function sectionCard(container: HTMLElement, heading: string): HTMLElement {
+  const h2 = Array.from(container.querySelectorAll("h2")).find(
+    (h) => h.textContent!.trim() === heading
+  );
+  const card = h2?.closest(".rounded-lg");
+  if (!card) throw new Error(`section "${heading}" not found`);
+  return card as HTMLElement;
+}
+
+function positionsIn(card: HTMLElement): number[] {
+  return Array.from(card.querySelectorAll(".w-12")).map((el) =>
+    Number(el.textContent!.trim())
+  );
+}
+
+function scenarioButtons(): HTMLButtonElement[] {
+  return screen
+    .getAllByRole("button")
+    .filter((b) => /without runner-up/i.test(b.textContent ?? "")) as HTMLButtonElement[];
+}
+
+function pressedScenario(): string {
+  const pressed = scenarioButtons().filter((b) => b.getAttribute("aria-pressed") === "true");
+  if (pressed.length !== 1) throw new Error(`expected exactly one pressed scenario, got ${pressed.length}`);
+  return pressed[0].textContent!.trim();
+}
+
+async function selectScenario(labelPart: RegExp) {
+  const target = scenarioButtons().find((b) => labelPart.test(b.textContent ?? ""));
+  if (!target) throw new Error(`no scenario button matches ${labelPart}`);
+  await fireEvent.click(target);
+}
+
+// Cross-tab helper: a real Do Draw state (8 groups, one unticked, seated)
+function doDrawActiveRunnerUps(untickedWinnerPosition: number): number[] {
+  const base = {
+    id: "e2e-do-draw",
+    createdAt: Date.now(),
+    numGroups: 8,
+    eventName: "",
+    round: 16,
+    baseWinnerPositions: [1, 16, 9, 8, 12, 5, 13, 4],
+    baseRunnerUpPositions: [11, 6, 14, 3, 10, 7, 15, 2],
+    baseByePositions: [] as number[],
+  };
+  const groups = base.baseWinnerPositions.map((pos, i) => ({
+    winner: { na: "", name: `W${i + 1}`, position: i === 0 ? untickedWinnerPosition : pos },
+    hasRunnerUp: i !== 0,
+    runnerUp: i === 0 ? null : { na: "", name: `R${i + 1}`, position: null },
+  }));
+  const state = { ...base, groups } as DrawPrepState;
+  return deriveActivePositions(state).runnerups;
+}
+
+// Feature acceptance -------------------------------------------------------
+
+describe("Draw Positions scenario sheets (feature)", () => {
+  it("8 winners / 7 runner-ups: two scenarios, lower-half default with bye 2, matching Do Draw's dropdown", async () => {
+    await calculateSheet("8", "7");
+
+    const buttons = scenarioButtons();
+    expect(buttons).toHaveLength(2);
+    expect(pressedScenario()).toMatch(/lower half/i);
+
+    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
+    expect(byes).toEqual([2]);
+    const rus = positionsIn(sectionCard(document.body, "Runner-Ups' Positions"));
+    expect(rus).not.toContain(2);
+    expect(rus).toHaveLength(7);
+
+    // Cross-tab: Do Draw with the runner-up-less group seated bottom (slot 16)
+    // derives the same active runner-up numbers the default scenario shows.
+    const doDrawRus = doDrawActiveRunnerUps(16);
+    expect([...doDrawRus].sort((a, b) => a - b)).toEqual(rus);
+  });
+
+  it("switching to the upper-half scenario moves the bye from 2 to 15 and re-renders the sheet", async () => {
+    await calculateSheet("8", "7");
+    await selectScenario(/upper half/i);
+
+    expect(pressedScenario()).toMatch(/upper half/i);
+    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
+    expect(byes).toEqual([15]);
+    const rus = positionsIn(sectionCard(document.body, "Runner-Ups' Positions"));
+    expect(rus).not.toContain(15);
+    expect(rus).toHaveLength(7);
+
+    const doDrawRus = doDrawActiveRunnerUps(1); // runner-up-less winner seated top
+    expect([...doDrawRus].sort((a, b) => a - b)).toEqual(rus);
+  });
+
+  it("8 winners / 6 runner-ups: three scenarios, most even split selected by default", async () => {
+    await calculateSheet("8", "6");
+
+    const buttons = scenarioButtons();
+    expect(buttons).toHaveLength(3);
+    expect(pressedScenario()).toMatch(/1 of 2/);
+
+    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
+    expect(byes).toEqual([2, 15]);
+  });
+
+  it("runner-ups equal to winners, or zero: legacy sheet with no selector", async () => {
+    await calculateSheet("8", "8");
+    expect(scenarioButtons()).toHaveLength(0);
+    expect(positionsIn(sectionCard(document.body, "Byes' Positions"))).toEqual([]);
+    expect(positionsIn(sectionCard(document.body, "Runner-Ups' Positions"))).toEqual([2, 3, 6, 7, 10, 11, 14, 15]);
+    cleanup();
+
+    await calculateSheet("8", "0");
+    expect(scenarioButtons()).toHaveLength(0);
+    expect(screen.queryByText("Runner-Ups' Positions")).toBeNull();
+    expect(positionsIn(sectionCard(document.body, "Byes' Positions"))).toEqual([]);
+  });
+
+  it("8 winners / 4 runner-ups: five scenarios collapse into the compact dropdown, default preselected", async () => {
+    await calculateSheet("8", "4");
+    expect(scenarioButtons()).toHaveLength(0); // more than four → dropdown, not buttons
+
+    const select = screen.getByRole("combobox") as HTMLSelectElement;
+    expect(select.options).toHaveLength(5);
+    expect(Number(select.value)).toBe(2); // default: most even split (h=2)
+
+    select.value = "4";
+    await fireEvent.change(select);
+    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
+    expect(byes).toEqual([10, 11, 14, 15]);
+  });
+
+  it("every scenario's lists partition the round together with the winners", async () => {
+    for (const [w, r] of [[8, 7], [8, 6], [8, 2], [5, 4], [5, 3], [16, 12]] as const) {
+      const base = await calculateDraws({ winners: w, runnerups: w });
+      const { buildDrawScenarios } = await import("../lib/drawScenarios");
+      const scenarios = buildDrawScenarios(
+        { winners: base.winners, runnerups: base.runnerups, byes: base.byes, round: base.rounds },
+        w - r
+      );
+      expect(scenarios.length).toBeGreaterThan(0);
+      const round = base.rounds;
+      for (const s of scenarios) {
+        const all = [...s.winners, ...s.runnerups, ...s.byes];
+        expect(new Set(all).size).toBe(round);
+        expect(s.byes).toHaveLength(round - w - r);
+      }
+    }
+  });
+});
diff --git a/web/src/pages/Draw.svelte b/web/src/pages/Draw.svelte
index a658f80..bc422d4 100644
--- a/web/src/pages/Draw.svelte
+++ b/web/src/pages/Draw.svelte
@@ -2,6 +2,7 @@
   import Btn from "../components/Btn.svelte";
   import { calculateDraws } from "../lib/calculateDraw";
   import SplitDraw from "../components/SplitDraw.svelte";
+  import { buildDrawScenarios, defaultScenarioIndex, scenarioLabel } from "../lib/drawScenarios";
 
   let winners = $state(20);
   let runnerups = $state(20);
@@ -18,6 +19,12 @@
   let runnerUpsPositions = $state([]);
   let byesPositions = $state([]);
 
+  // Scenario sheets: when some groups have no runner-up, the bye layout depends
+  // on which half those groups' winners are drawn to — present every variant.
+  let scenarios = $state([]);
+  let selectedScenario = $state(0);
+  let missingCount = $state(0);
+
   let winnersGrpsOf4 = $derived(groupInto4s(winnersPositionDisplay));
   let runnerUpsGrpsOf4 = $derived(groupInto4s(runnerUpsPositions));
   let byesGrpsOf4 = $derived(groupInto4s(byesPositions));
@@ -36,6 +43,32 @@
     if (n <= 2) return String(n);
     return "=" + (Math.pow(2, Math.floor(Math.log2(n - 1))) + 1);
   }
+
+  let seedOrder = [];
+  function buildPlayers(winnersList, runnerupsList, byesList) {
+    const list = [];
+    for (let i = 0; i < round; i++) {
+      list.push(`${i + 1}`);
+    }
+    byesList.forEach((pos) => {
+      list[pos - 1] = `${pos}: BYE`;
+    });
+    winnersList.forEach((pos, i) => {
+      list[pos - 1] = `${pos}: Winner: ${winnerSeedLabel(i + 1)}`;
+    });
+    runnerupsList.forEach((pos) => {
+      list[pos - 1] = `${pos}: Runner-up`;
+    });
+    return list;
+  }
+
+  function applyScenarioLists(winnersList, runnerupsList, byesList) {
+    players = buildPlayers(winnersList, runnerupsList, byesList);
+    winnersPositions = [...winnersList];
+    runnerUpsPositions = [...runnerupsList].sort(numberOrder);
+    byesPositions = [...byesList].sort(numberOrder);
+  }
+
   let calculatePromise = $state();
   function calculate() {
     players = [];
@@ -43,31 +76,33 @@
     runnerUpsPositions = [];
     byesPositions = [];
     round = 0;
-    calculatePromise = calculateDraws({ winners, runnerups }).then((data) => {
+    scenarios = [];
+    const missing = winners - runnerups;
+    const useScenarios = runnerups > 0 && missing > 0;
+    calculatePromise = calculateDraws({ winners, runnerups: useScenarios ? winners : runnerups }).then((data) => {
       round = data.rounds;
-      for (let i = 0; i < round; i++) {
-        players.push(`${i + 1}`);
+      seedOrder = data.winners;
+      missingCount = missing;
+      if (useScenarios) {
+        scenarios = buildDrawScenarios(
+          { winners: data.winners, runnerups: data.runnerups, byes: data.byes, round: data.rounds },
+          missing
+        );
+        selectedScenario = defaultScenarioIndex(scenarios, missing);
+        const chosen = scenarios[selectedScenario];
+        applyScenarioLists(seedOrder, chosen.runnerups, chosen.byes);
+      } else {
+        applyScenarioLists(data.winners, data.runnerups, data.byes);
       }
-      data.byes.forEach((pos) => {
-        players[pos - 1] = `${pos}: BYE`;
-        byesPositions.push(pos);
-      });
-      data.winners.forEach((pos, i) => {
-        players[pos - 1] = `${pos}: Winner: ${winnerSeedLabel(i + 1)}`;
-        winnersPositions.push(pos);
-      });
-      data.runnerups.forEach((pos) => {
-        players[pos - 1] = `${pos}: Runner-up`;
-        runnerUpsPositions.push(pos);
-      });
-      players = players;
-      winnersPositions = winnersPositions;
-      runnerUpsPositions.sort(numberOrder);
-      runnerUpsPositions = runnerUpsPositions;
-      byesPositions.sort(numberOrder);
-      byesPositions = byesPositions;
     });
   }
+
+  function switchScenario(idx) {
+    const chosen = scenarios[idx];
+    if (!chosen) return;
+    selectedScenario = idx;
+    applyScenarioLists(seedOrder, chosen.runnerups, chosen.byes);
+  }
 </script>
 
 <div class="container mx-auto pt-3 px-3 flex flex-col">
@@ -100,6 +135,35 @@
   <div class="flex justify-end mr-2 mt-2">
     <Btn cls="bg-red-500 text-white" onclick={calculate}>Calculate</Btn>
   </div>
+  {#if scenarios.length > 1}
+    <div class="mx-2 mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Bye layout scenario">
+      {#if scenarios.length <= 4}
+        {#each scenarios as s, i}
+          <button
+            type="button"
+            class="border rounded px-3 py-1 text-sm {i === selectedScenario
+              ? 'border-red-500 bg-red-50 text-red-700 font-medium'
+              : 'border-gray-300 text-gray-600'}"
+            aria-pressed={i === selectedScenario ? 'true' : 'false'}
+            onclick={() => switchScenario(i)}
+          >
+            {scenarioLabel(s, missingCount)}
+          </button>
+        {/each}
+      {:else}
+        <select
+          class="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:border-red-500"
+          aria-label="Bye layout scenario"
+          value={String(selectedScenario)}
+          onchange={(e) => switchScenario(Number(e.target.value))}
+        >
+          {#each scenarios as s, i}
+            <option value={String(i)}>{scenarioLabel(s, missingCount)}</option>
+          {/each}
+        </select>
+      {/if}
+    </div>
+  {/if}
   {#await calculatePromise}
     <div
       class="rounded-lg mt-4 mx-2 p-4 shadow-md bg-blue-100 flex items-center"


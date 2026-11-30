# Progress: position combobox

Design: docs/plans/2026-11-30-position-combobox/position-combobox-design.md

Branch: 2026-11-30-position-combobox

Setup: n/a

Started: 2026-11-30T10:53:34+08:00

Last updated: 2026-11-30T03:29:30.245Z

Feature phase: done

## Requirements
| # | Done | Requirement | Per-req ceremony | Commit |
|---|------|-------------|-----------------|--------|
| 1 | ✅ | Typable prefix-filtered picker | — | c8d3944 95fc54a |
| 2 | ✅ | Commit and revert semantics | — | 431be3f a02c588 95fc54a |
| 3 | ✅ | Clearing a committed position | — | d21e908 |
| 4 | ✅ | Guard — only available positions committable | — | aef91a1 |
| 5 | ✅ | Parity — existing clear/select behavior pinned by the suite | — | 2f6a9d6 |

## Execution summary
| R# | Requirement | How it was built | Deviated? | Evidence |
|----|-------------|------------------|-----------|----------|
| 1 | Typable prefix-filtered picker | PositionCombobox.svelte: text input (no type attr, inputmode numeric) with prefix filter, always-in-DOM hidden listbox, ARIA combobox contract, per-instance label, highlight-first-match state machine; swapped into GroupCard for both rows, {#key} wrappers and parseInt handlers removed. R1 criteria covered by new component tests. | — | vitest run src/components/PositionCombobox.test.ts: 7 passed; commit c8d3944 |
| 2 | Commit and revert semantics | State machine landed with the R1 component; R2 criteria pinned by ten component tests: highlight-defaults-first Enter, arrow navigation, zero-match Enter inert, ambiguous/no-match/unique blur rules, Esc revert, no-op commit skip, untouched focus+blur no-op, external value change keeping in-flight typing. | none — behavior was implemented in the R1 slice; R2 added only its pinning tests, so there was no separate red phase | vitest run src/components/PositionCombobox.test.ts: 17 passed (431be3f, a02c588) |
| 3 | Clearing a committed position | The × button (rendered only while a value is committed and not disabled) fires mousedown+preventDefault and dispatches exactly one null payload; the E2E and component tests pin clear parity with the old empty select option. The ×/blur race and the hidden-when-disabled rules are covered. | — | vitest run src/components/PositionCombobox.test.ts: 21 passed (d21e908) |
| 4 | Guard — only available positions committable | Guard held by construction (commits resolve only against the filtered pool) and pinned: no commit path escapes the pool, the card's own committed number stays listed (GroupCard derivation test), and the page-level test proves the runner-up list equals DrawPrep's opposite-half pool exactly ([13,14] for winner at 1). | — | vitest run: 141 passed incl. opposite-half pool test (aef91a1) |
| 5 | Parity — existing clear/select behavior pinned by the suite | Parity proven two ways: the page feature test diff touches only the reader-shim helper (assertion lines byte-identical, verified by git diff master...HEAD), and new GroupCard tests pin the winner-pick, runner-up-pick, clear-to-null payloads and the disabled runner-up picker. Full suite green. | — | vitest run: 145 passed; git diff master...HEAD shows helper-only change in DrawPrep.feature.test.ts |

## Deviation records

**Enter acts only on an edited picker (R2 refinement, review finding).** The design confirmed
"Enter always commits the highlighted option when matches exist", which let focus + Enter on an
untouched picker place `positions[0]` with zero typing — a ceremony misfire risk the native
select never had. Resolved toward the design's own parity intent (untouched focus + blur is a
no-op): Enter now requires the edited-since-focus flag. Rejected alternative: pin focus+Enter
auto-commit as intended and add a guard-rail warning. Design doc R2 amended in 95fc54a.

**Blur commits only a non-empty query (R2 refinement, review finding).** The empty query
prefix-matches the whole pool, so typing then deleting back to empty would silently commit the
only remaining position on a size-1 pool. Blur's unique-match commit now additionally requires a
non-empty query; the untouched rule is unchanged. Design doc R2 amended in 95fc54a.

## Code digest

<!-- Written once, after the feature review passes; never back-filled per requirement. -->

### Summary
Both position pickers on every group card are now `PositionCombobox` comboboxes: focus shows the
full available pool (committed value pre-selected for overwrite), typing digits prefix-filters,
Enter/arrows/Esc/blur follow an edited-since-focus state machine, and × clears a placement with
the same single null payload the old empty select option emitted. Payloads, pools, chart,
warnings, and storage are unchanged — the swap is leaf-only, with `{#key}` wrappers removed so
in-flight typing survives other cards' commits.

### Flow
- **Spine** — `GroupCard renders -> [R1] PositionCombobox(pool, value, label) -> focus opens full pool -> type digits prefix-filters -> [R2] Enter commits highlighted (edited only) -> dispatchWinnerUpdate/RunnerUpUpdate -> DrawPrep occupied recompute -> chart + storage`
- **Branches**
  - `zero matches -> "No match" hint, Enter inert, blur reverts` [R2]
  - `blur with unique non-empty match -> commit` [R2]
  - `Esc / reverting blur / no-op commit -> revert(), nothing dispatched` [R2]
  - `× mousedown (preventDefault) -> onCommit(null), query discarded, exactly one dispatch` [R3]
  - `runner-up picker disabled while winner unplaced -> no ×, inert input` [R3/R4]
  - `pool change while typing -> query + open list survive, list re-renders, blur applies normal rules` [R1]
  - `every commit resolves against filtered pool ⊆ available ∪ own committed` [R4]
  - `was: native selects re-keyed on every pool change (wiping sibling typing)` [R1]

### Gotchas
- Storage persists on unmount — page tests must read `storageLoad` only after `cleanup()` (the
  feature E2E asserts storage after cleanup).
- The combobox input deliberately renders no `type` attribute; adding one would shift the
  frozen `input[type='text']` selectors in the existing feature tests.
- `DrawPrep.feature.test.ts` assertions are frozen byte-identical; only its reader-shim helper
  may change.

### Key files
- `web/src/components/PositionCombobox.svelte` — the whole picker: state machine, ARIA contract, × clear
- `web/src/components/GroupCard.svelte` — swap-in, shared `selectOptions` derivation, `{#key}` removal
- `web/src/components/PositionCombobox.test.ts` — component tests for the R1–R4 criteria
- `web/src/pages/DrawPrep.combobox.feature.test.ts` — the feature-acceptance E2E + opposite-half pool test
- `web/src/pages/DrawPrep.feature.test.ts` — reader-shim helper only; assertions untouched

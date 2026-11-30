# Design: position combobox

## At a glance

Referees place group winners and runner-ups into knockout-chart positions by picking numbers
from a native `<select>` whose list can hold dozens of sparse position numbers (e.g. a 16-draw
with byes offers `[1, 8, 9, 12, 16]`; bigger draws offer dozens) — during the live draw ceremony
they read a number off a physically drawn card and then hunt for it by scrolling. Both pickers
(winner and runner-up on each group card) become a typable combobox: focus shows every available
position like today, typing digits filters by prefix, Enter commits, × clears — same payloads,
same guard, visibly the same card.

**Key decisions**

- Custom combobox component (`PositionCombobox.svelte`) replaces both native selects — the only
  approach honoring every agreed interaction (full list when empty, prefix filter, highlighted
  Enter, no-match hint). (rejected: native `<datalist>` — filtering and commit semantics vary by
  browser, uncontrollable; validated bare number input — loses browse-when-empty entirely.)
- Dropdown is an absolutely positioned listbox inside a relative wrapper; the highlighted option
  is kept in view with `scrollIntoView({ block: "nearest" })`, which also rescues bottom-of-page
  cards by scrolling the page rather than clipping the list. (rejected: Popover API + CSS anchor
  positioning — anchor positioning unsupported in Firefox and Popover only newly Baseline; polyfill
  machinery is not justified for a ≤~128-item list.)
- The `{#key availablePositions.join(",")}` wrappers around the selects are removed: the input owns
  its text, pool updates re-render the list reactively, and in-flight typing is no longer wiped when
  another card commits a position.
- Text input with `inputmode="numeric"` and a digits-only query — never `type="number"`
  (spinner buttons, awkward value semantics).
- Each instance carries an accessible name via `aria-label` ("Group N winner position" /
  "Group N runner-up position"); the `placeholder="Position"` stays as a visual hint only;
  `autocomplete="off"` keeps browser autofill out of the custom dropdown; × is a real
  `<button type="button">`.
- The no-match hint is visual-only (no live region) — per-keystroke announcements would spam
  assistive tech; the listbox/option semantics already expose list changes.

| R# | Requirement in one line | Risk |
| --- | --- | --- |
| R1 | Typable prefix-filtered picker replaces both selects | low |
| R2 | Enter / blur / Esc commit-and-revert semantics | low |
| R3 | × clears a committed position back to null | low |
| R4 | Only available positions can ever be committed | low |
| R5 | Existing clear/select behavior pinned by the unchanged suite | low |

## Requirements

### R1: Typable prefix-filtered picker

Both position pickers on a group card are comboboxes: focusing with empty text lists every
available position, typing digits filters by prefix, and picking commits the same payload the
selects emit today. The widget exposes the combobox accessibility contract.

**Acceptance criteria**
- Given a card whose winner pool is `[1, 4, 5, 8]`, When the winner picker gains focus with empty
  text, Then the dropdown lists exactly 1, 4, 5, 8 — every available position.
- Given the same pool, When the query is `4`, Then the list narrows to 4 only; and When the query
  is `48`, Then no option is offered and a "No match" hint row is shown.
- Given any non-digit keystroke, When entered, Then the query is unchanged (non-digits ignored).
- Given the referee picks position 5 (Enter on it or click), When committed, Then the card
  dispatches the same winner-update payload today's select emits (`position: 5` on the winner).
- Given the referee is typing in one card's picker and another card commits a position, When the
  pool update arrives, Then the in-flight query and open list survive and re-render against the
  new pool (no remount wipes them).
- Given the picker rendered, When its DOM is inspected, Then the input carries `role="combobox"`
  with `aria-expanded`, `aria-controls`, `aria-activedescendant` and an instance-specific
  accessible name, and the dropdown carries `role="listbox"` with `role="option"` children whose
  `aria-selected` marks the committed option, while the input's `aria-activedescendant` names the
  highlighted option.

### Checkpoints: none
### Review: skip

### R2: Commit and revert semantics

Enter commits the highlighted option (the highlight defaults to the first match) — and only on
an edited picker, so a stray Enter on untouched focus never places a position (native-select
parity); blur commits only an edited, non-empty unique match and otherwise reverts; Esc reverts
and closes; and a no-match query never changes the committed value.

**Acceptance criteria**
- Given pool `[1, 8, 9, 12, 16]` and query `1` (matching 1, 12, 16), When ↓ ↓ highlights 16 and
  Enter is pressed, Then 16 is committed and displayed as the input's value. (The highlight starts
  on the first match; see the state machine under Components.)
- Given query `1` with the default highlight on the first match, When Enter is pressed without
  arrowing, Then the highlighted first match (1) is committed.
- Given a query with zero matches, When Enter is pressed, Then nothing dispatches and the dropdown
  stays open with the hint.
- Given query `9` leaving exactly one match, When Enter is pressed, Then 9 is committed.
- Given query `1` with three matches and no highlight chosen, When focus leaves the picker,
  Then the display reverts to the committed value and no update dispatches.
- Given query `16` matching exactly one, When focus leaves the picker, Then 16 is committed.
- Given a query with no matches (e.g. `99`), When focus leaves the picker, Then the previously
  committed value is kept, the hint clears, and no update dispatches.
- Given an open dropdown, When Esc is pressed, Then the text reverts to the committed value and
  the dropdown closes without dispatching.
- Given a query that uniquely matches the already-committed number, When Enter or blur fires,
  Then no update dispatches (no-op commits are skipped — a native select only fires on change).
- Given the picker focused and not edited since focus, When blur fires, Then nothing dispatches —
  no auto-commit of a unique pool match (matching today's select, where focus + blur is a no-op).
- Given a non-empty query with focus, When the committed value changes externally (another card's
  commit cascades into this picker), Then the query and open list are kept, the list re-renders
  against the new pool, and blur afterwards applies the normal commit/revert rules.

### Checkpoints: none
### Review: skip

### R3: Clearing a committed position

A committed position can be cleared back to null via a × button — the same clear path today's
empty "Position" option provides, for undoing a mis-entry during the ceremony.

**Acceptance criteria**
- Given a committed winner position (e.g. 5), When the × beside the picker is activated, Then the
  card dispatches the same clear payload today's empty select option emits (`position: null`) and
  the picker returns to its placeholder.
- Given no position committed, When the picker renders, Then no × appears.
- Given a disabled picker (runner-up while its group's winner is unplaced), When the card renders,
  Then no × appears and the input cannot be edited — matching today's disabled select.
- Given a unique in-flight query and a committed value, When × is activated, Then exactly one
  dispatch happens (`position: null`) — the in-flight query is discarded, never blur-committed
  first.

### Checkpoints: none
### Review: skip

### R4: Guard — only available positions committable

Every commit path sources from the pool the card passes in, so an occupied position, a number
outside the round structure, or a same-half runner-up slot can never be committed — the guard
the native select gave for free survives by construction.

**Acceptance criteria**
- Given DrawPrep's pools (winners minus occupied; runner-ups restricted to the opposite half of
  their group's winner), When any commit path fires (Enter, click, blur), Then the committed
  number is always a member of the pool passed to the picker.
- Given a committed position that is the card's own (no longer in others' pools), When the picker
  is focused, Then that committed number appears among the listed options — the
  re-add-own-committed-position rule is preserved.
- Given the runner-up pool for a group, When its list renders, Then it equals exactly the
  opposite-half filtered list DrawPrep computes today (no new numbers, none missing).

### Checkpoints: none
### Review: skip

### R5: Parity — existing clear/select behavior pinned by the suite

The existing component and page test suites pass with their select-driving helpers swapped for
combobox-driving helpers and their assertions unchanged, proving that clearing and selecting
behave exactly as before the swap.

**Acceptance criteria**
- Given the suites after the swap, When the full vitest run executes, Then every test that does
  not drive the position pickers passes with its assertions byte-identical to the pre-swap
  versions — including the page-level feature scenarios' read assertions of chart, warning, and
  persisted-state outcomes.
- Given the tests that must change, When enumerated, Then they are exactly: the existing card
  test that reads the select's option list (rewritten to assert the same data — 1, 4, 5, 8 —
  through the combobox's option list), plus new parity tests pinning the winner pick payload,
  the runner-up pick payload, the clear-to-null payload, and the disabled runner-up picker (the
  R3 and R4 criteria).
- Given a clean checkout of the branch, When `vitest run` executes from the web workspace,
  Then the entire suite is green.

### Checkpoints: none
### Review: skip

## Approaches considered

- **A — custom combobox component (chosen).** One `PositionCombobox.svelte` used for both
  pickers; full control of filter, commit, revert, clear, disabled, and accessibility semantics;
  desktop-keyboard-first with touch fully supported (numeric keypad via `inputmode`, ≥ 48 px
  coarse-pointer targets). Cost: ~120 lines and combobox keyboard/a11y details done by hand — mitigated
  by the ≤~128-item pools, the pinned parity suite, and the ARIA contract in R1.
- **B — native `<datalist>` (rejected).** ~15 lines, but filtering behavior, commit behavior,
  and rendering are each browser's choice (Chrome prefix-filters, Safari and Firefox differ),
  with no no-match hint and no control over Enter/blur — per-browser surprises are unacceptable
  in a live ceremony tool.
- **C — validated plain number input, no dropdown (rejected).** Fastest raw typing, but drops
  the agreed show-all-when-empty browsing: the referee loses "what's still open?" when a drawn
  card is surprising.
- **Auto-suggesting the next expected position (rejected before the fork).** Draw positions are
  structure-driven and non-consecutive, read off a physical card draw — there is no sequence to
  suggest.

## Architecture

One new leaf component, `web/src/components/PositionCombobox.svelte`;
[GroupCard.svelte](../../../web/src/components/GroupCard.svelte) swaps both native selects for it
(winner row and runner-up row). DrawPrep, DrawPrepGroups, the pool derivations, the chart,
warnings, and storage are untouched. The `{#key}` wrappers around the selects disappear with them.

## Components

```js
// PositionCombobox.svelte — public props
let { positions = [], value = null, disabled = false, label, onCommit } = $props();
```

- `positions` — the guarded pool, exactly what the selects receive today (GroupCard's
  `winnerSelectOptions` / `runnerUpSelectOptions` pass through unchanged, including the
  re-add-own-committed-position rule, so a committed number always stays visible and
  re-selectable in the list).
- `value` — the committed position (number or null); `onCommit(number | null)` — null only from
  the × button. Every commit path skips when the parsed number equals the current committed
  value (a native select only fires on change).
- `label` — instance-specific accessible name, e.g. `Group ${groupIndex} winner position`.
- Markup: a relative wrapper containing the text input (renders **no `type` attribute** —
  text by default, so text-input selectors keep working; `inputmode="numeric"`,
  `autocomplete="off"`, `placeholder="Position"`, `role="combobox"`, `aria-expanded`,
  `aria-controls`, `aria-activedescendant`, the app's existing gray-border / red-focus styling),
  the × `<button type="button">` (only while a value is committed and not disabled; commits on
  `mousedown` with `preventDefault` so the input never blur-commits first, discarding any
  in-flight query — exactly one dispatch; target ≥ 24×24 CSS px, bumping to ≥ 48 px on coarse
  pointers; the × icon stays visually compact — on mobile the target is reached with invisible
  padding for hit-area expansion, no layout shift), and the dropdown `role="listbox"` — always in
  the DOM and `hidden` while closed;
  absolutely positioned below the input, capped height with overflow scroll, options ≥ ~24 px
  tall (≥ 48 px targets on coarse pointers), `role="option"` + `aria-selected` marking the
  committed option, the highlighted option named by `aria-activedescendant` and scrolled into
  view with `scrollIntoView({ block: "nearest" })`; a non-selectable "No match" hint row when
  the query filters to nothing.
- Internal state: `query` (text), `open`, `activeIndex`, and an edited-since-focus flag.
  Display and filter follow the flag: untouched since focus → the input shows the committed
  value fully selected and the list shows the full pool; edited → the input shows the query and
  the list prefix-filters on it. On focus: flag cleared, query emptied, dropdown opens with the
  full pool. The highlight starts on the first match whenever the list opens or the filtered
  list changes; ↓ / ↑ move it with wrap-around; an external pool change clamps it to the
  nearest valid index. Blur commits only when the picker was edited since focus (an untouched
  focus + blur dispatches nothing, like today's select). Esc, commit, or a reverting blur clear
  the flag and the query.

## Data flow

Unchanged everywhere: GroupCard still derives both option lists; `onCommit` feeds the same
position-update handlers the selects used (`dispatchWinnerUpdate("position", pos)` /
`dispatchRunnerUpUpdate("position", pos)`), so DrawPrep's occupied-position recompute,
opposite-half runner-up filtering, chart placement, warnings, and persistence behave identically.
GroupCard's option-list derivations are the single source of truth for what is committable.

## Error handling

- No match: hint row shown while typing; blur (or Esc) reverts to the committed value; nothing
  dispatches. An occupied or nonexistent number is unreachable by construction — GroupCard's
  pool is the available positions plus the card's own committed position
  (GroupCard.svelte:11–21), and every commit path resolves against that pool, so no *other*
  card's position can ever be committed.
- Typing is sanitized to digits; parse happens once at commit (`parseInt`), never per keystroke.
  No-op commits (same number as committed) are skipped.
- Blur racing a pick or a clear is avoided by committing on `mousedown` with `preventDefault` —
  options and × alike — so exactly one dispatch happens, matching the single change event
  today's select emits.
- External value changes never yank the display while the referee is typing: the in-flight query
  and open list survive, the list re-renders against the new pool, and blur afterwards applies
  the normal commit/revert rules.

## Testing

Parity-first, per the design's driving requirement:

- Component card tests: the dropdown-contents test is rewritten against the combobox with the
  same data asserted; new parity tests pin the pick payload, clear payload, and disabled state
  (R3, R4 criteria).
- New `PositionCombobox` tests cover R1–R4 criteria directly (filter, highlight, Enter/blur/Esc,
  × clear, no-match revert, non-digit ignored, roles present).
- Page-level feature tests: the `querySelectorAll("select")` helpers become combobox-driving
  helpers (open, type, Enter/click, ×), while every scenario's assertions stay byte-identical —
  the text-input helpers keep working untouched because the combobox input renders no `type`
  attribute. This is the page-level proof that existing behavior survived (R5).
- Recipes from `docs/lessons.md` apply: `resolve: { conditions: ['browser'] }` for component
  tests, `afterEach(cleanup)` in every test file, structural DOM lookups via `closest`, and the
  set-`checked`-before-firing pattern for the (untouched) toggle tests.
- Reader shim for the frozen page-level assertions: the scenarios that read a picker through
  select-shaped APIs keep their assertion text untouched via a helper that returns
  `{ value, options }` — `value` read from the input's display text ("" when empty), `options`
  mapped from the listbox's `role="option"` children (present in the DOM even while the dropdown
  is closed). Driving helpers (open, type, Enter/click, ×) and this reader together replace the
  old select helpers without touching a single assertion line.

## Feature acceptance

- Given a DrawPrep session with groups, byes, and runner-ups, When the referee places a winner by
  typing a prefix and pressing Enter, places a runner-up the same way, and clears one placement
  with ×, Then the chart placement, warnings, and persisted state are identical to the pre-change
  behavior for those same actions, and the full `vitest run` suite is green.

### Feature review: auto

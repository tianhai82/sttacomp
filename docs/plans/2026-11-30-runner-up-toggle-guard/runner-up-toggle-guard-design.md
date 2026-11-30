# Design: Guard the "Has runner-up" toggle on Do Draw

## At a glance

On the Do Draw page, one accidental click on "Has runner-up" deletes that runner-up's NA, name and position on the spot, and half a second later the saved copy is gone too. The click target is a strip the full width of the card, sitting between the Winner inputs and the Runner-up inputs. This change makes the untick harmless instead of locking the control: the NA and name are kept and only the position is released, an untick that affects anything asks first, and the toggle moves to the card's title line as a small label. The runner-up position dropdowns keep offering exactly what they offer today.

**Key decisions**
- Keep the runner-up's NA and name when a group is unticked; release only the position. The cascade already follows this rule (a position may be cleared, a name never is), and the dropdowns depend on the flag, the winner's position and the occupied positions, so nothing else moves. (rejected: stash the position and restore it on re-tick — the released slot may have become a bye or been taken by then)
- Ask before an untick when the group's runner-up record has an NA, a name or a position, or when the untick would clear another group's drawn position. Cancel changes nothing. That is the only way an accidental click has no effect once positions are drawn. (rejected: undo toast — more code for the same protection; rejected: a "Start draw" step that disables the checkbox — it only narrows the window, needs an unlock path and a new saved field, and leaves the destructive untick in place)
- Put the toggle on the title line after "Group N" as a label sized to its content: box and words clickable, the space to the right not. The click area is padded to 24 px tall with no visual change, and the title line gets 12 px more room under it. Measured in the real app: a 99 × 24 px target instead of 546 × 16 px, and never above a Position select. (rejected: right end of the title line — directly above the winner Position select; rejected: only the box clickable — safer still, but the words should stay clickable; rejected: in front of the title — a leading checkbox reads as "select this row"; rejected: a 16 px tall click area with 8 px more room — under the 24 px minimum target size of the accessibility guidelines)
- Work out on the page what an untick affects, from the same slot rules as the cascade, give each card that answer, and ask from the card before anything changes. A cancelled untick must never reach the state or leave the box showing unticked. (rejected: apply the untick and revert on Cancel — the box is bound one way, so it can show unticked while the state still says ticked; relying on a redraw after Cancel fails the same way)
- Leave the saved-draw and export format alone. A runner-up record with no position is a shape the cascade already produces, and every reader ignores such a record because its position is empty. Exported files carry an unticked group's hidden NA and name, and import accepts them as they are.

| R# | Requirement in one line | Risk |
|---|---|---|
| R1 | Unticking keeps the runner-up's NA and name and releases only the position; ticking brings the name back | Low |
| R2 | An untick that affects a saved detail or another group's position asks first, and Cancel changes nothing; harmless unticks stay instant | Low |
| R3 | The toggle is a compact label on the card's title line, away from the Position selects | Low |

## Requirements

### R1: Unticking keeps the runner-up's identity and releases the position
Unticking a group no longer deletes its runner-up. The NA and name are kept and the position is cleared. Ticking the group again brings the runner-up row back with NA and name filled and the position to be picked again. Ticking never asks anything. The runner-up position choices offered to other groups change exactly as they do today.

**Acceptance criteria**
- Given a group whose runner-up has NA "MAS", name "Ali" and a position, When the user unticks the group, Then the card shows no runner-up row and the saved draw holds that runner-up with NA "MAS", name "Ali" and no position.
- Given a group unticked as above, When the user ticks it again, Then the runner-up row returns showing NA "MAS" and name "Ali" with the position unselected, and no dialog appears.
- Given a group unticked with kept NA and name, When the draw is exported, Then the file shows that group with its runner-up flag off and its runner-up's NA and name beside it, with no position.
- Given a file exported as above, When it is imported, Then the imported draw holds the same NA and name with no position, and that group shows no runner-up row.
- Given a saved draw or an imported file where an unticked group has no runner-up record at all, When the user ticks the group, Then an empty runner-up row appears.
- Given the fully drawn 5-group state, When Group 1 is unticked, Then the only runner-up position offered to Group 2 is 13, no runner-up position is offered to Groups 3, 4 and 5, and the chart shows 14 as a BYE.

### Checkpoints: none
### Review: skip

### R2: An untick that affects something asks first
An untick asks for confirmation in two cases: when the group's runner-up record has an NA, a name or a position, and when the untick would clear another group's drawn runner-up position. Cancel leaves everything as it was. OK applies the untick as R1 describes it, including the existing yellow warning when a position is cleared. An untick in neither case is applied immediately, with no dialog. Ticking never asks.

**Acceptance criteria**
- Given a group whose runner-up has a name and no position, in a draw where no position is drawn, When the user unticks the group, Then a dialog asks: "Remove the runner-up of Group 3 from the draw? Their name is kept in case you tick this again. Their position will be cleared." with that group's own number.
- Given a group whose runner-up row is empty, in a draw where no position is drawn, When the user unticks the group, Then the runner-up row hides immediately and no dialog appears.
- Given the fully drawn 5-group state, When the user unticks Group 1, Then the dialog asks: "Remove the runner-up of Group 1 from the draw? Their name is kept in case you tick this again. Their position will be cleared. This will also clear the drawn runner-up position of Group 2."
- Given the fully drawn 5-group state with Group 1's runner-up row emptied, When the user unticks Group 1, Then the dialog asks: "Remove the runner-up of Group 1 from the draw? This will also clear the drawn runner-up position of Group 2."
- Given the fully drawn 5-group state with the browser having already flipped Group 1's box, When the user cancels the dialog, Then the box shows ticked again, every group's NA, name and position and the chart are unchanged, no warning is shown, and the saved draw's groups in browser storage are identical to what they were before the click.
- Given the fully drawn 5-group state, When the user unticks Group 1 and confirms, Then Group 2's runner-up position is unselected, Group 2's runner-up keeps its NA and name, and the warning "Group 2 runner-up position cleared (no longer valid)" is shown as it is today.
- Given the box of a group whose untick asks first is activated without a pointer, which a browser delivers as a click on the box, When the dialog is cancelled, Then the box shows ticked and the group is unchanged.

### Checkpoints: none
### Review: skip

### R3: The toggle is a compact label on the card's title line
The checkbox and the words "Has runner-up" sit on the card's title line after "Group N", as one clickable label sized to its content, beside the group title rather than inside the heading, so the heading still reads "Group N". The box's accessible name names the group as well, for example "Group 3 has runner-up". The label's click area is 24 px tall with no visual change. The checkbox row that today sits between the Winner row and the Runner-up row is gone. An unticked card shows no runner-up row, as today. The title line carries 12 px more space under it than today, and it may wrap when the text is enlarged.

**Acceptance criteria**
- Given any group card, When the page renders, Then the checkbox and the words "Has runner-up" are inside one label, that label lies in the card's title line beside the group title, and the label contains nothing but the checkbox and those words.
- Given any group card, When the page renders, Then the heading reads "Group N" alone and the box's accessible name includes the group's number.
- Given any group card, When the page renders, Then there is no checkbox between the Winner row and the Runner-up row.
- Given a ticked group, When the user clicks the words "Has runner-up", Then the group is unticked through the same confirm path as clicking the box.
- Given a ticked group, When the user clicks the title line to the right of the words, Then nothing happens.
- Given an unticked group, When the user clicks the words "Has runner-up", Then the group is ticked with no dialog and its runner-up row appears.
- Given an unticked group, When the page renders, Then the card shows the title line and the Winner row only.

### Checkpoints: none
### Review: skip

## Problem

The Do Draw page shows one card per group with a Winner row and a Runner-up row. Between them sits a checkbox labelled "Has runner-up" (`web/src/components/GroupCard.svelte:90-99`). Three things make it a trap:

1. The whole row is the click target. The label is a flex container, so it fills the card's width: measured 546 × 16 px on a 1280 px screen, with the three Winner inputs 8 px above it and the three Runner-up inputs 8 px below it.
2. Unticking deletes at once. The groups form sets the runner-up record to nothing (`web/src/components/DrawPrepGroups.svelte:17-19`), and ticking again creates a blank one (`GroupCard.svelte:50`), so the NA, name and position cannot be recovered. This was specified in the original plan ("Unchecking hides/clears runner-up fields", `docs/plans/completed/2026-05-03-draw-prep-implementation.md:147`). No other click in the app deletes a typed name without a confirm: deleting a draw asks (`web/src/pages/DrawPrep.svelte:194`, `web/src/components/DrawList.svelte:23`) and replacing one on import asks (`web/src/lib/importDraw.ts:70`). The position cascade does still run without asking; it clears positions, not names.
3. It is permanent after half a second. Auto-save writes to browser storage 500 ms after a change (`DrawPrep.svelte:203-210`), and that is the only copy.

An untick also changes the draw. A group without a runner-up turns one runner-up slot into a bye (`web/src/lib/positions.ts:17-45`), which can invalidate another group's drawn position. The cascade then clears that position and keeps the name (`positions.ts:117-136`), with a yellow warning that disappears after 4 seconds (`DrawPrep.svelte:139-143`, `:294-302`). (settled by sketch: the app's real `positions.ts` and `draw.ts` over 135 untick cases, 2–16 groups, every position drawn → 105 of them cleared another group's runner-up position.) The people using the page work names first, then all winners' positions, then all runners-up' positions, so for them an untick normally happens before anything is drawn. Referees who untick late hit the cascade.

The existing cascade already has the rule this design borrows: a position may be cleared, a name is never cleared.

## Approaches considered

- "Start draw" step that disables the checkbox once the draw has begun (the original idea). The instinct is right, that "has runner-up" is a pre-draw fact. As a fix it falls short: the same click still wipes the name before Start is pressed, nothing forces the press, a disabled box needs an unlock path for late changes, and a new saved field has to be defaulted in saved draws and exports. It leaves the oversized target and the destructive untick in place. Not built. If a draw phase is wanted for its own sake (names locked during the ceremony), it is a separate topic.
- Undo toast with a snapshot of the groups. Fully reversible, including the cascade, but it is more code than a confirm and it only helps if the user notices in time. Rejected for this change.
- Keep the checkbox where it is and only shrink the target. The smallest change, but a box between the two input rows is 8 px from inputs on both sides. Rejected once the title line measured better.
- Right end of the title line. The first proposal. Measured 99 × 16 px sitting 10 px above the winner Position select and the right end of the Name input. Rejected by the user: the Position selects are clicked in the second pass.
- Title line, after the title, only the box clickable. Measured safest: a 25 × 25 px target above the inert "Winner" label, 379 px from the Position selects. Rejected by the user in favour of keeping the words clickable.
- In front of the title ("[x] Group 1 has runner-up"). Same safe position, but a checkbox placed before a title is the universal "select this row" pattern. Rejected.
- Title line, after the title, box and words clickable as a content-sized label, with more room under the title. Chosen. (settled by sketch: rendered in the real app at 1280 px and 375 px → target 99 × 16 px at today's spacing, 10 px above the Winner NA and Name inputs; a click 60 px to the right of the words lands on the heading, not the toggle; with 8 px more room the target is 19 px above those inputs and no input is within 16 px, and a card is 130 px tall against 146 px today; with the label padded to 24 px tall and 12 px more room the gap to the inputs is 20 px and a card is 138 px tall; the winner Position select is 300 px to the right on desktop and 48 px below on a phone, where it wraps onto its own line.) The one-line fit was measured at the default text size only, so the title line is allowed to wrap when the text is enlarged.
- Confirm only when the group's own runner-up has details, or also when another group's drawn position would be cleared. Chosen: also then. In the sketch most late unticks moved another group's runner-up, and today the only notice is a warning that vanishes after 4 seconds.
- Stash the position on untick and restore it on re-tick when the slot is still free. Rejected: the released slot may have become a bye or been taken, and the cascade does not restore positions either. Picking again matches the existing behaviour.
- An explicit "Remove runner-up" / "Add runner-up" action instead of a checkbox. Rejected: a larger change, and referees already know the checkbox wording.
- Apply the untick and revert on Cancel. Rejected: the box's checked state is bound one way from the flag, so after a native toggle that is never applied to the state the box can show unticked while the state says ticked. Asking first has the same trap unless the card handles it: a native box flips before any handler runs, and the binding is only re-applied when the flag changes. So the card stops the flip or flips it back on Cancel, and never depends on the framework redrawing the box.
- Clearing the position of an unticked group's runner-up on import. Not built; see the known gap under Error handling.

## Architecture

- `GroupCard.svelte` owns the toggle and the dialog. Each card is given, as a prop, what unticking its own group affects, computed on the page. A card rendered without that prop behaves as if nothing is affected. Before it unticks a group the card checks that answer and, when anything is affected, shows the confirm. The untick is stopped before the box flips, or the flip is undone on Cancel: the box's checked state is bound one way from the flag (`GroupCard.svelte:94`) and is only re-applied when the flag changes, so a redraw cannot be relied on. Ticking never asks; it keeps whatever runner-up record the group already has and creates an empty one only when there is none.
- `DrawPrepGroups.svelte` applies the untick: the flag goes off and the runner-up keeps its NA and name with the position cleared. It hands each card the page's answer for that group.
- `DrawPrep.svelte` (the page) computes what unticking group N affects from the current state, using the same slot rules the cascade uses. The untick is imagined with the flag off and the position cleared, the active positions are re-derived, and any other group whose drawn runner-up position would then be invalid is named. The answer has two parts: whether the group's own runner-up record has an NA, a name or a position, and which other groups' drawn positions would be cleared. It is a pure question; nothing is changed while it is answered.
- `web/src/lib/positions.ts` holds that question as a pure function next to `deriveActivePositions`, `findInvalidRunnerUpIndices` and `clearInvalidRunnerUps`, so it is unit-tested without mounting the page. The page has no component test today, and that does not change.
- The dialog is the browser's native confirm, as for deleting a draw (`DrawPrep.svelte:194`) and replacing a draw on import (`web/src/lib/importDraw.ts:70`). OK removes, Cancel keeps.

The card builds the dialog text from two optional parts after a fixed first sentence, "Remove the runner-up of Group N from the draw?":

- when the group's own runner-up has an NA, a name or a position: "Their name is kept in case you tick this again. Their position will be cleared."
- when another group's drawn position would be cleared: "This will also clear the drawn runner-up position of Group X."

A normal untick removes one slot, so it clears at most one other group; the second part takes a list ("the drawn runner-up positions of Groups 2 and 5") in case an imported file ever places two runners-up on one slot.

## Data flow

- Untick, OK: the card asks, the user confirms, the card dispatches the flag change, the groups form clears the position and keeps NA and name, the page runs the existing cascade, the state changes, and auto-save writes it 500 ms later.
- Untick, Cancel: the card stops before dispatching. No state change, no save, no cascade, and the box shows ticked.
- Untick in neither case: no dialog; the same path as OK.
- Tick: the card ticks without asking. The runner-up record is kept, and an empty one is created only when there is none. The page re-derives the active positions, so a slot that had become a bye is a runner-up slot again. No dialog.
- Runner-up position choices are derived as today from the flag, the group's winner position and the occupied positions (`DrawPrep.svelte:44-53`). A kept runner-up has no position, so it occupies nothing.
- Export writes the groups as they are (`DrawPrep.svelte:174-191`), so an unticked group appears with its flag off and its runner-up's NA and name beside it. Import already accepts a runner-up record with no position, and a group with no record at all (`importDraw.ts:30-38`, `:50-58`). No format change, no migration.

## Error handling

Cancel is a no-op at every level: the card does not dispatch, so no other component can observe the attempt. The dialog adds no new failure mode. Storage and import failures behave as today.

Known gap, left as it is: an imported file in which an unticked group's runner-up still carries a position. Import checks only that a position is in range (`importDraw.ts:50-58`) and runs no cascade, so that runner-up is hidden on the card yet holds the slot and appears on the chart. The app never writes such a file, because after this change an untick always clears the position; only a hand-edited file can contain one.

## Testing

- The pure question in `positions.ts` is unit-tested against the reference states below, including the cases where neither part applies, where the unticked group's own record is empty, and where the group's own runner-up holds the slot that becomes the bye (Group 2 in the reference state: R1 clears its own position, so no other group is named).
- The card's behaviour is tested through its public update callback with the page's answer supplied by the test and the dialog stubbed, as the import tests stub dialogs (`web/src/lib/importDraw.test.ts:52-54`).
- A fired click does not flip a checkbox in happy-dom. The Cancel test therefore reproduces the browser itself: it sets the box to unticked before firing the event the card handles, or asserts that the event's default was prevented. A Cancel test that passes without that proves nothing about the box.
- A real key press cannot be reproduced in happy-dom. The click-without-pointer path is tested, and a real Space press is checked by hand.
- The groups form's untick is tested through its change callback: NA and name kept, position cleared.
- The feature acceptance runs through the page component with a saved draw seeded in browser storage, so the page's wiring of the question is covered too. The repo has no browser end-to-end runner; this is the closest equivalent. (settled by sketch: a throwaway test rendered `DrawPrep.svelte` with its route parameter passed as a prop and a saved draw seeded through `storage.save` → without the router the page rendered the five cards and the chart, and an untick ran the cascade, showed the warning and reached storage through the auto-save)
- The page saves again 500 ms after it loads, so a storage baseline in a test is the stored groups, not the whole stored entry.
- Export and import cannot both be driven from one mounted page: export builds a file download (`DrawPrep.svelte:174-191`) and import lives on the list page. The test captures the exported content at the download seam and feeds that text to the import path directly.
- The chart renders a desktop and a mobile markup at once (`DrawPrepChart.svelte:135-176`, `:179-219`), so every position label appears twice in the DOM. Chart assertions compare against a baseline or look for one specific position.
- The target size (99 × 24 px) and the 20 px gap are visual and cannot be asserted in happy-dom. They are checked by eye in the dev server at a desktop and a phone width, and once with enlarged text to see the title line wrap.

## Reference states

Both states use 5 groups. The draw has 16 positions; winner slots are 1, 8, 9, 12 and 16; runner-up slots are 4, 5, 6, 13 and 14; byes are 2, 3, 7, 10, 11 and 15. Every winner and runner-up has a NA and a name.

The fully drawn 5-group state:

| Group | Winner position | Runner-up position |
|---|---|---|
| 1 | 1 | 13 |
| 2 | 8 | 14 |
| 3 | 9 | 5 |
| 4 | 12 | 4 |
| 5 | 16 | 6 |

Unticking Group 1 turns slot 14 into a bye. Group 2's runner-up, who was at 14, loses the position and is offered 13, which Group 1's runner-up released. (settled by sketch: `deriveActivePositions` and `clearInvalidRunnerUps` on this state → runner-up slots 4, 5, 6, 13; byes 2, 3, 7, 10, 11, 14, 15; Group 2 cleared. Through the mounted page, the same untick today → no dialog, Group 1's runner-up record removed, Group 2's runner-up keeps NA and name with the position cleared and 13 as its only choice, the warning shown, 14 shown as a BYE; ticking Group 1 again → a blank runner-up record.)

Unticking Group 2 turns slot 14 into a bye as well, and slot 14 is Group 2's own runner-up slot. No other group is affected, so that untick's dialog has the first part only. (settled by sketch: `deriveActivePositions` and `findInvalidRunnerUpIndices` on the imagined untick of each group → Group 1 clears Group 2; Groups 3 and 4 clear Group 5; Groups 2 and 5 clear no other group.)

The undrawn 5-group state is the same groups with no position set anywhere.

## Feature acceptance

- Given the fully drawn 5-group state, When the user clicks "Has runner-up" on Group 1 and cancels the dialog, Then every group's NA, name and position and the chart are exactly as before the click, no warning is shown, the saved draw's groups in browser storage are identical to what they were before the click, and Group 1's box still shows ticked.
- Given the fully drawn 5-group state, When the user unticks Group 1 and confirms, Then Group 1 shows no runner-up row, the chart shows 14 as a BYE, the warning "Group 2 runner-up position cleared (no longer valid)" is shown, Group 2's runner-up position is unselected with 13 as its only choice, and the saved draw still holds Group 1's runner-up NA and name with no position.
- Given the state after that confirmed untick, When the user ticks Group 1 again, Then its runner-up row returns with NA and name filled and the position unselected, no dialog appears, and the chart shows 14 as an unplaced Runner-up again.
- Given the undrawn 5-group state with Group 3's runner-up row emptied, When the user unticks Group 3, Then its runner-up row hides immediately and no dialog appears.
- Given the undrawn 5-group state, When the user unticks Group 4 and cancels the dialog, Then Group 4's runner-up row is still shown with its NA and name.

### Feature review: auto

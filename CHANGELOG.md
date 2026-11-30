# Changelog

## 2026-11-30 — Tab retention & red favicon (v2.4.0)

- Switching the header tabs no longer resets anything: both pages stay mounted and the URL only toggles visibility — the Draw Positions sheet (inputs, Ascending toggle, scenario notes), the open draw in Do Draw (not the My Draws list), the mobile Groups/KO Chart sub-tab, and a half-filled setup form all survive the switch (see docs/adr/0003)
- The Do Draw tab remembers the sub-view you left: editing a draw, tab away, tab back returns to that draw; an explicit "← Back to My Draws" is respected and lands on the list
- Opening, confirming, or importing a draw always starts on the Groups sub-tab; the KO Chart sub-tab still survives tab switches
- Tabs now highlight on every route — including while editing a draw, where previously neither tab lit up — and mistyped URLs show the nearest sensible view instead of a blank page
- The browser-tab favicon is the paddle motif in the brand red (SVG favicon, PNG kept as fallback)

## 2026-11-30 — Scenario sheets on Draw Positions (v2.3.0)

- When runner-ups are fewer than winners, the Draw Positions sheet now shows the most even legal layout plus a note listing exactly what changes per case, phrased as the referee's card workflow: which runner-up cards to discard and which bye-pool cards go into the runner-up draw
- Even missing counts (2, 4, 6…) add an advice line: draw those winners to different halves — the printed numbers already match that recommendation
- Sheet numbers are guaranteed to match the Do Draw tab's dropdowns: both tabs compute through one shared release rule, pinned by a cross-tab consistency test suite (see docs/adr/0002)
- Legacy behavior unchanged when runner-ups equal winners or are zero; whole-number counts up to 128 winners accepted on the scenario path — larger or fractional input shows an error instead of an unusable sheet

## 2026-11-30 — Typable position picker

- Both position pickers on a group card are now typable: focus shows every available position, typing digits filters by prefix, Enter places the highlighted position — no more scrolling long number lists (v2.2.0)
- Arrow keys move the highlight, Esc reverts, blur keeps the committed value unless the typed number matches exactly one open position
- A × beside a placed position clears it, same as the old empty option; positions already taken by another group can never be picked
- Runner-up picker stays disabled until its group's winner is placed; fully keyboard-accessible (ARIA combobox) and touch-friendly (numeric keypad, large tap targets)
- Export format and payload behavior unchanged — all placement/clear outcomes identical to the previous selects

## 2026-11-30 — Guarded "Has runner-up" toggle

- Unticking a group no longer deletes its runner-up: NA and name are kept and only the position is released; ticking the group again restores the row (v2.1.0)
- An untick that would clear a saved detail or another group's drawn runner-up position asks for confirmation first; Cancel changes nothing
- The "Has runner-up" toggle moved from the strip between the input rows to a compact label beside the group title, out of the mis-click zone
- Export format unchanged — a file may carry an unticked group's runner-up NA and name; such files import exactly as before

## 2026-05-16 — URL routing & import improvements

- Added `/draw-prep/draw/:id` route — each draw has a shareable URL with browser back/forward support
- Import button always visible in DrawList header (not just during editing or when list is empty)
- Drag & drop works on non-empty draw list
- Import collision handling: replace existing draw or import with a new name (with re-prompt on duplicate names)
- No more inappropriate "replace current draw" warning on empty list
- Removed Import button from editing view (DrawPrepGroups) — import creates a new draw, belongs in list context
- `onDestroy` saves state on component teardown to prevent data loss on navigation
- Extracted import logic to `importDraw.ts` with 12 unit tests

## 2026-05-16 — Empty state & delete UX

- Always show "My Draws" list (no longer skips to setup when empty)
- Empty state now has drag-and-drop zone + Import Draw button
- Moved delete action to trash icon in top nav bar (removed Reset button from groups)
- Updated confirm dialog text from "Reset" to "Delete"

## 2026-05-14 — Multiple saved draws

- Added "My Draws" landing page on /draw-prep — card grid of all saved draws
- Create, open, switch between, and delete draws from the list
- Draws sorted by most recently modified
- "Back to My Draws" link in the editing view
- Empty state with "Create your first draw" CTA when no draws exist
- Added `listAll()` to storage module with full test coverage (4 new tests)

## 2026-05-13 — Hash-based routing

- Added `svelte-spa-router` for client-side hash routing
- Draw Positions accessible at `#/` (default)
- Do Draw accessible at `#/draw-prep`
- Shareable URLs, browser back/forward, and bookmarks now work
- Ready for nested routes (e.g. `#/draw-prep/:id`)

## 2026-05-09 — Modernize toolchain

- Upgraded to Svelte 5 (runes), Vite 6, Tailwind CSS 4
- Removed svetamat dependency — replaced with lightweight Btn.svelte + plain HTML
- Migrated all components to Svelte 5 runes ($props, $state, $derived, $effect)
- Replaced self-hosted fonts with Google Fonts CDN
- Replaced elevation classes with Tailwind shadow utilities
- Added component tests with @testing-library/svelte (71 tests total)
- Added svelte-check for type checking
- Clean build with zero errors

## 2026-05-09 — Event name for Draw Prep

- Optional event name field in Draw Prep setup
- Event name shown in groups heading (e.g. "U13 Boys Singles — Groups (4)")
- Export filename includes event name and timestamp (e.g. `draw-U13 Boys Singles-2026-05-09 14-30.json`)
- Event name preserved on import and auto-restore
- Improved setup form layout with consistent label-above fields


## 2025-05-05 — Mobile-responsive Draw Prep layout

- Bottom tab bar navigation on mobile for DrawPrep page
- Chart sub-tabs (Quarter / Semi / Final) on mobile
- Removed footer from App.svelte

## 2025-05-03 — Draw Preparation feature

- New "Draw Preparation" page with group-based knockout draw workflow
- Group cards with winner/runner-up input fields and position dropdowns
- Runner-up half constraint and cascade on winner reposition
- Live KO chart preview (DrawPrepChart)
- Export to JSON / Import from JSON
- Auto-save to localStorage with 7-day expiry
- Unit tests for storage and position derivation logic

## 2025-05-02 — Remove backend

- Removed backend/API dependencies; app is now a pure static site
- Deployed as Firebase Hosting static site

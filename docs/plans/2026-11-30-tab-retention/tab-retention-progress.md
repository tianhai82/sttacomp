# Progress: tab-retention

Design: docs/plans/2026-11-30-tab-retention/tab-retention-design.md

Branch: tab-retention

Setup: n/a

Started: 2026-11-30T14:45:00Z

Last updated: 2026-11-30T15:19:31.962Z

Feature phase: done

## Requirements
| # | Done | Requirement | Per-req ceremony | Commit |
|---|------|-------------|-----------------|--------|
| 1 | ✅ | Keep-alive visibility shell | — | c4e16c5 |
| 2 | ✅ | Do Draw tab returns to the sub-view you left | — | 1895899 |
| 3 | ✅ | Tab highlighting matches the shown view | — | 7559eaa |
| 4 | ✅ | Unknown locations render a sensible page | — | 051159e |

## Execution summary
| R# | Requirement | How it was built | Deviated? | Evidence |
|----|-------------|------------------|-----------|----------|
| 1 | Keep-alive visibility shell | New Shell.svelte hosts the header and both pages permanently; the location toggles Tailwind hidden on wrapper divs, and DrawPrep gets params parsed from the current location. App.svelte slims to a catch-all Router route. | — | Commit c4e16c5: Shell.feature.test.ts 2/2 (visibility matrix, hidden list mount leaves Positions DOM untouched); shell.e2e 8/9 with only FA2 red pending R2, suite 200/201 otherwise green |
| 2 | Do Draw tab returns to the sub-view you left | Shell remembers the last Do Draw sub-route in a $state updated only while the location is inside /draw-prep; the tab href derives from it (#-prefixed) and DrawPrep's params freeze while on Positions. DrawPrep resets mobileTab to groups at every editing-session entry (openDraw, confirmGroups, importDraw). | — | Commit 1895899: R2 probes 3/3 + full suite 204/204 with the E2E fully green (FA2 remembered-href round-trip included) |
| 3 | Tab highlighting matches the shown view | Swapped the tabs' exact-match use:active paths for RegExp prefixes (Positions /^(?!draw-prep)/, Do Draw /^\/draw-prep/), so the shown view and its highlight always agree, including the editing route and garbage hashes. | — | Commit 7559eaa: highlighting probe green across all four locations; full suite 205/205 |
| 4 | Unknown locations render a sensible page | Pinned the unknown-location behavior that R2's parser already delivers: prefix garbage (/draw-prep/foo) renders the Do Draw list without redirecting, and a trailing-slash editing hash resolves the draw (the review-mandated optional trailing slash in EDIT_RE). | none in behavior; the two probes passed immediately because the criteria were implemented by construction with R2 — recorded here rather than manufacturing a fake red | Commit 051159e: both R4 probes green; full suite 207/207 |

## Deviation records

- **The Router component was removed entirely rather than kept with a catch-all route**
  (found at feature review, 2026-11-30): the design's `{ "*": Shell }` catch-all would only
  have wrapped Shell in the Router's rendering slot, but Shell reads the reactive `router`
  singleton directly and the singleton self-registers its `hashchange` listener — the Router
  component has nothing left to do. Observable behavior is identical (deep links, browser
  back/forward, `push`/`link`/`active` all run on the singleton; suite proves it). Rejected
  keeping the no-op catch-all: one more moving part for zero behavior.

## Code digest

<!-- Written once, after the feature review passes; never back-filled per requirement. -->

### Summary
The app now mounts both pages for its whole lifetime behind a new Shell (header included);
the URL hash only toggles which page is visible, so switching tabs keeps the Positions sheet,
the open draw, the mobile sub-tab and a half-filled setup exactly as left. Shell remembers the
last Do Draw sub-route (list or editing id) and aims the Do Draw tab at it, with clear-on-back
falling out of the app's own navigation; tabs highlight by prefix match. DrawPrep resets the
mobile sub-tab to Groups at every entry into an editing session.

### Flow
- **Spine** — `hashchange -> router singleton -> [R1] Shell visibility deriveds -> hidden toggles on one wrapper -> visible page unchanged`
- **Branches**
  - `location inside /draw-prep -> [R2] memory effect updates doDrawId (edit id or list)` [R2]
  - `location elsewhere -> memory frozen; tab href aims at the remembered view` [R2]
  - `Back to My Draws / resetDraw push /draw-prep -> memory becomes list (clear-on-back)` [R2] — was: remount dropped you on the list anyway
  - `openDraw / confirmGroups / importDraw -> mobileTab resets to Groups` [R2] — was: Router remount reset it
  - `EDIT_RE miss or hash not /draw-prep* -> [R4] nearest sensible page, hash untouched` — was: blank content area
  - `editing route (incl. trailing slash) -> [R3] Do Draw tab highlighted` — was: neither tab highlighted
- **Side effects** — reads: `router.location` (reactive singleton), localStorage via DrawPrep's existing autosave · writes: none beyond DrawPrep's own flows
### Gotchas
- Deep link to an editing route first renders DrawPrep in list mode for one effect cycle
  before the remembered-route effect promotes the id (converges; FA7 pins it).
- `mobileTab` retention across tab switches depends on the component never unmounting — any
  future change that re-introduces unmounts silently reverts to today's reset behavior.
- The remembered id is frozen while on Positions; a draw deleted in another tab is only
  noticed on reopen (loadDrawById miss already pushes to the list).
### Key files
- `web/src/pages/Shell.svelte` — new: header + both pages + remembered sub-route + prefix highlighting
- `web/src/App.svelte` — slims to rendering Shell (Router component removed, see deviation)
- `web/src/pages/DrawPrep.svelte` — three one-line mobileTab resets at editing-session entry
- `web/src/shell.e2e.test.ts` — FA1–FA9, the enforced spec, drives the real hash
- `web/src/pages/Shell.feature.test.ts` — per-requirement probes R1–R4

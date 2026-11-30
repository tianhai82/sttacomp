# Design: Tab retention (keep-alive shell)

## At a glance

Switching the header tabs (Draw Positions ↔ Do Draw) resets both views: the Positions sheet
vanishes (inputs revert to 20/20, zero persistence on that page) and Do Draw drops back to the
My Draws list instead of the draw being edited. The tabs are routes; svelte-spa-router unmounts
the page on every switch, destroying component state. This design mounts both pages for the
app's lifetime behind a new Shell component and lets the route only toggle visibility, so every
view — sheet, inputs, open draw, mobile sub-tab, half-filled setup — is retained by
construction, with no serialization anywhere.

**Key decisions**
- Keep-alive shell: both pages stay mounted; the route toggles visibility via Tailwind
  `hidden` on wrapper divs — retains everything by construction.
  (rejected: per-page persistence — any state not hand-listed silently resets, the exact bug
  class being fixed; would also serialize the Positions sheet in a form the pending
  bye-variants UI amendment would have to keep valid)
- Remembered Do Draw sub-route drives the Do Draw tab href — returning to the exact view
  (list or editing `:id`) you left; clear-on-back falls out of the existing
  `push('/draw-prep')` navigation, no `lastOpenId` storage key.
  (rejected: `loadMostRecent()`-style auto-redirect on mount — bounce-back risk after a
  deliberate exit, plus a fourth storage key)
- `mobileTab` (mobile Groups/KO-Chart sub-tab) resets to Groups at every entry into an editing
  session (`openDraw`, `confirmGroups`, `importDraw`) — retention applies across tab switches
  only; in-Do-Draw navigation starts fresh, matching the enter-names-first workflow.
  (rejected: sub-tab carry-over across draws — an accidental side effect of remount removal,
  a decision nobody made; today every open resets to Groups because the Router remounts
  DrawPrep)
- Scroll retention dropped (user decision 2026-11-30): no save/restore; Positions returns
  scrolled to top; Do Draw panels keep their scroll as a side effect of being internal
  `overflow-y-auto` scrollers.
- Reload persistence unchanged: Positions none (user decision Q6 2026-11-30); Do Draw keeps
  its existing localStorage autosave, and the URL hash already preserves the editing route
  across a reload.
- Tab highlighting fixed to prefix matching via RegExp `use:active` paths — today neither tab
  highlights on `/draw-prep/draw/:id` because `active` uses exact-match patterns.
  (verified in installed packages: `web/node_modules/svelte-spa-router/dist/active.svelte.js:71`
  feeds the path through regexparam's `parse`, which compiles `/draw-prep` to `^/draw-prep/?$`)
- svelte-spa-router v5 facts the design relies on (settled by reading the installed package,
  `web/node_modules/svelte-spa-router/dist/`): v5 exports a reactive `router` singleton
  (`RouterStateImpl`, `$state.raw`/`$derived`, updated on `hashchange`) — there is no `location`
  store in v5; a `"*"` route key compiles via regexparam to `^/(.*)/?$`, a true catch-all; the
  `link` action reads the anchor's `href` attribute at click time
  (`Router.svelte:216`), so a dynamic href works; `active` accepts a RegExp path directly
  (`active.svelte.js:47-48,71`).

| R# | Requirement in one line | Risk |
|----|-------------------------|------|
| R1 | Keep-alive shell: both pages mounted, route toggles visibility, state survives round-trips | |
| R2 | Do Draw tab returns to the sub-view (list or editing) you left | |
| R3 | Tab highlighting matches the view actually shown | |
| R4 | Unknown locations render a sensible page instead of blank | |

## Requirements

### R1: Keep-alive visibility shell
The Router routes everything to a single catch-all Shell; exactly one page is visible per
location, and neither page ever unmounts during tab switches.

**Acceptance criteria**
- Given the app at any hash, Then exactly one of the two page wrappers is visible: Do Draw for
  `/draw-prep*` locations, Draw Positions for everything else (including `/`).
- Given a calculated Positions sheet (e.g. winners 24, runner-ups 20), When the hash changes to
  `/draw-prep` and back to `/`, Then the identical sheet renders with inputs and Ascending
  toggle unchanged and no loading spinner — no re-calculation occurred.
- Given an in-progress Do Draw editing session (groups filled, KO chart placed), When the hash
  changes to `/` and back to a `/draw-prep` route, Then the same editing session renders with
  all entries intact.
- Given the app freshly loaded at `#/`, Then Do Draw renders in list mode while hidden — its
  mount effect reads stored draws once (observable via a `listAll` spy), and the Positions
  wrapper's rendered DOM is identical before and after the hidden mount.
- Given the app loaded at `#/draw-prep/draw/:id` (deep link), Then the editing view of that
  draw renders, loaded from localStorage — Shell's first render passes through list mode for
  one effect cycle before the remembered-route effect promotes the id.

### Checkpoints: none
### Review: skip

### R2: Do Draw tab returns to the sub-view you left
Shell remembers the last Do Draw sub-route — updated only while the location is inside
`/draw-prep` — and the Do Draw tab navigates to it.

**Acceptance criteria**
- Given draw X open in editing view, When switching to Positions and clicking the Do Draw tab,
  Then the editing view of X reappears (not My Draws), the tab having navigated to
  `/draw-prep/draw/X`.
- Given the Do Draw list view, When switching to Positions and clicking the Do Draw tab, Then
  the list view reappears.
- Given draw X open in editing view, When "← Back to My Draws" is clicked (navigating to
  `/draw-prep`), then Positions, then the Do Draw tab, Then the list view appears — the
  explicit in-app navigation updated the memory to list.
- Given an import or new-draw confirm (both navigate to `/draw-prep/draw/:id`), When switching
  tabs away and clicking Do Draw, Then that freshly opened draw is the view returned to.
- Given the KO Chart sub-tab active on draw X, When "← Back to My Draws" and then draw Y is
  opened, Then Y opens with the Groups sub-tab active — `mobileTab` resets to `'groups'` at
  every entry into an editing session (`openDraw`, `confirmGroups`, `importDraw`), while tab
  switches still retain it.

### Checkpoints: none
### Review: skip

### R3: Tab highlighting matches the shown view
The Positions tab highlights on `/` and any non-draw-prep location; the Do Draw tab highlights
on every `/draw-prep*` location, including the editing route.

**Acceptance criteria**
- Given the editing route `/draw-prep/draw/:id`, Then the Do Draw tab carries the active
  classes (today neither tab highlights there).
- Given `/` or a non-draw-prep hash, Then the Positions tab carries the active classes and the
  Do Draw tab the inactive ones.
- Given any `/draw-prep*` hash, Then the Positions tab carries the inactive classes.

### Checkpoints: none
### Review: skip

### R4: Unknown locations render a sensible page
Garbage hashes render the nearest sensible view instead of a blank content area; no redirect.

**Acceptance criteria**
- Given a hash that does not start with `/draw-prep` (e.g. `/nonsense`), Then Positions content
  shows and the hash is left unchanged.
- Given a `/draw-prep`-prefixed hash that is not a draw route (e.g. `/draw-prep/foo`), Then the
  Do Draw list view shows.

### Checkpoints: none
### Review: skip

## Approaches considered

- **A — Keep-alive shell (chosen).** Both pages mounted for the app's lifetime; the route only
  toggles visibility; a remembered sub-route drives the Do Draw tab href. Retains everything by
  construction — sheet, inputs, toggle, open draw, mobile sub-tab, half-filled setup, transient
  warnings — with no serialization and no new storage keys. Costs: both pages' mount effects run
  once (Do Draw's `listAll()` localStorage read while hidden — harmless); `onDestroy`'s
  save-flush fires only on full unload (after autosave has long since saved); a new Shell
  component to test.
- **B — Per-page persistence (rejected).** Router untouched; each page serializes its own
  slice (Positions sheet blob, `lastOpenId`, `mobileTab`, setup fields — ~4 new storage keys).
  Loser: any state not hand-listed silently resets — the exact bug class being fixed — and the
  serialized sheet blob would need to stay valid under the pending bye-variants UI amendment on
  the same page.
- **Hybrid B + last-sub-route memory on tab clicks (rejected without full exploration):**
  strictly more moving parts than either A or B — serialization surface plus click
  interception.
- **Scroll save/restore (dropped by user decision 2026-11-30):** an explicit
  save-on-switch/restore-after-toggle mechanism would have retained scroll positions; dropped
  as not needed. Consequence accepted: Positions returns scrolled to top; Do Draw panels keep
  their scroll via their internal scrollers.

## Problem

The header tabs are routes (`/` → Draw, `/draw-prep` and `/draw-prep/draw/:id` → DrawPrep,
`web/src/App.svelte:9-13`). svelte-spa-router swaps the page component on every tab click, so
component-local state dies with the unmount. Draw Positions holds everything in component
`$state` (`web/src/pages/Draw.svelte:7-28`) with zero persistence — the computed sheet,
scenario notes, and Ascending toggle are lost on every switch. Do Draw persists draw data to
localStorage (debounced autosave + unmount flush, 7-day TTL, `web/src/pages/DrawPrep.svelte:207-220`,
`web/src/lib/storage.ts`) but loses its place: editing view derives from route params
(`DrawPrep.svelte:28`), so tab-back lands on the My Draws list; the mobile Groups/KO-Chart
sub-tab (`:22`) and a half-filled setup form reset with it. Referees flip between the position
sheet and the draw-in-progress mid-event; a blanked sheet is the core pain, list-instead-of-
open-draw the second.

## Architecture

`App.svelte` slims to rendering one new `web/src/pages/Shell.svelte`. The Router keeps a single
catch-all route `{ "*": Shell }`. Shell renders the header (moved from App.svelte, Logo
included) plus both page components inside plain wrapper divs whose Tailwind `hidden` class is
derived from `router.location`. A `$state` field remembers the last Do Draw sub-route id,
updated by an `$effect` only while the location is inside `/draw-prep`; the Do Draw tab's href
is derived from it. Browser back/forward and history semantics are unchanged — they still run
on the hash. Deep links converge through one effect cycle: Shell first renders DrawPrep in
list mode (`id: null`, one `listAll()` pass), then the remembered-route effect promotes the id
and the load effect fetches the draw (today the Router passes `{id}` on first mount); an
expired or missing id still ends at the list via the existing push.

```svelte
<script>
  import { router } from "svelte-spa-router";
  import Draw from "./Draw.svelte";
  import DrawPrep from "./DrawPrep.svelte";

  const DO_DRAW_RE = /^\/draw-prep/;
  // Trailing slash tolerated, matching the replaced router's regexparam pattern.
  const EDIT_RE   = /^\/draw-prep\/draw\/([^/]+)\/?$/;

  // Updated only while inside Do Draw, so a round-trip through
  // Positions returns to the exact view (list or editing) you left.
  let doDrawId = $state(null);
  $effect(() => {
    if (DO_DRAW_RE.test(router.location)) {
      const m = router.location.match(EDIT_RE);
      doDrawId = m ? m[1] : null;
    }
  });
  // Always emitted #-prefixed: the link action prefixes only at action init, so a
  // bare path href would leak into the DOM once reactive (404s on direct open).
  let doDrawHref = $derived("#" + (doDrawId ? `/draw-prep/draw/${doDrawId}` : "/draw-prep"));
  let inDoDraw   = $derived(DO_DRAW_RE.test(router.location));
</script>

<header> …
  <!-- Positions tab: use:active={{ path: /^\/(?!draw-prep)/, … }} -->
  <!-- Do Draw tab: href={doDrawHref} use:active={{ path: /^\/draw-prep/, … }} -->
</header>

<div class:hidden={inDoDraw}><Draw /></div>
<div class:hidden={!inDoDraw}><DrawPrep params={{ id: doDrawId }} /></div>
```

## Components

- `web/src/pages/Shell.svelte` (new, ~60 lines): header + both pages + visibility deriveds +
  remembered sub-route effect. The only new component.
- `web/src/App.svelte`: reduces to imports + `<Shell />`; header markup and route map move out.
- `web/src/pages/Draw.svelte`: zero changes. `web/src/pages/DrawPrep.svelte`: one 3-line
  change — `mobileTab` resets to `'groups'` at every entry into an editing session
  (`openDraw`, `confirmGroups`, `importDraw`), so removing the remount doesn't let the
  sub-tab carry across draws (R2). DrawPrep's `view` is `$derived` from `params.id` and its
  load `$effect` reacts to prop updates — that reaction path exists today. What is new: under
  the shell, list↔editing transitions happen **without a remount** — the replaced Router
  actually remounts DrawPrep on those transitions today (v5 wraps each route pattern in a
  distinct component closure — `Router.svelte:358,538-542`), which is exactly why `mobileTab`
  resets today. Remount-free transitions are a fresh execution path the pages have never
  exercised, covered explicitly by R2's criteria and FA.

## Data flow

Unchanged inside both pages, except the R2 `mobileTab` reset at editing-session entry.
Positions keeps calculating in place; Do Draw keeps its debounced
localStorage autosave, unmount flush (now firing only on full unload), import/export, and
reset flows. Hidden-page effects keep running while invisible (autosave debounce, 4-second
warning timers) — all harmless reads/writes the page already performs.

## Error handling

- Bad or expired draw id: `loadDrawById` already pushes `/draw-prep` on miss
  (`DrawPrep.svelte:256-258`) → the remembered sub-route updates to list; behavior unchanged.
- Garbage hashes: R4 — nearest sensible page, no redirect, no console noise.
- Restore failures: none exist — there is no restore step; state never leaves the mounted
  components during tab switches.

## Testing

New `Shell.feature.test.ts`: mount Shell (precedent: `DrawPrep.feature.test.ts:52` mounts
pages directly without the Router component; the `router` singleton self-registers its
`hashchange` listener at import), drive `window.location.hash` — happy-dom dispatches
`hashchange` asynchronously via `setTimeout`, so flush between drive and assert (await a
tick / `waitFor`; rapid hash writes coalesce, drive one at a time) — and assert: visibility
flips per R1; sheet retention across a round-trip per R1; deep-link editing route per R1;
remembered href, clear-on-back, import-flow memory, and the `mobileTab` reset per R2;
active-class presence per R3; garbage-hash fallbacks per R4. Existing page suites are
untouched (pages unchanged) and must stay green. A browser run on the dev server checks layout
identity (the wrapper divs must not shift anything) and the mobile sub-tab round-trip.

## Feature acceptance

- Given a calculated Positions sheet (winners 24, runner-ups 20, Ascending on), When switching
  to Do Draw and back to Positions, Then the identical sheet, inputs, and toggle render with no
  loading spinner.
- Given draw X open in Do Draw editing view, When switching to Positions and back via the Do
  Draw tab, Then the editing view of X reappears (not My Draws) with groups and KO chart
  intact.
- Given the Do Draw list view, When tab away and back, Then the list view reappears.
- Given the KO Chart sub-tab active on draw X, When "← Back to My Draws" then opening draw Y,
  Then Y opens with the Groups sub-tab active (R2's session-entry reset).
- Given draw X open in editing view, When "← Back to My Draws", tab to Positions, tab back,
  Then the My Draws list appears.
- Given a mobile viewport with the KO Chart sub-tab active, When tab away and back, Then the
  KO Chart sub-tab is still active.
- Given a half-filled setup form (event name and group count typed, not confirmed), When tab
  away and back, Then the typed values are still shown.
- Given a reload at `#/draw-prep/draw/:id` of a saved draw, Then the editing view restores from
  localStorage (existing behavior intact).
- Given a reload at `#/` after a sheet was calculated, Then Positions starts empty.
- Given a garbage hash such as `/nonsense`, Then the Positions content shows.

### Feature review: auto

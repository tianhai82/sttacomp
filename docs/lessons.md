# Lessons Learned

<!--
Agent: read this at the start of each task during executing-tasks.
Follow every rule. Add new rules when you catch yourself making repeat mistakes.
Retire rules that no longer apply during finalizing.
-->

## Rules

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
- When two surfaces must never disagree on a computation, extract one shared primitive both call — keeping implementations separate with only consistency tests between them still allows drift.
- Normalize whitespace (`replace(/\s+/g, " ")`) before string-contains assertions on browser-test `textContent` — component templates break text across source lines and the DOM keeps the newlines.
- Hand-derived algorithm results cited as design evidence must be recomputed by running the real code first — a hand-traced loop order silently differed from the implementation and a reviewer's recomputation caught it.
- Guard free number inputs where derived collections scale with the value (whole-number check + upper bound at the collection site) — per-item materialization multiplies memory with the input.
- svelte-spa-router v5 export shapes: `router`, `link`, `push`, `replace` are named exports of the main entry, but `active` is a **subpath** export — `import active from "svelte-spa-router/active"`. Importing `{ active }` from the main entry yields `undefined` and the action silently never applies its classes.
- The long-running Vite dev server on port 5199 goes stale across git branch switches — HMR-tagged requests start returning 500 (e.g. `global.css?t=…`) and pages render blank. Kill and restart the server instead of debugging the app.

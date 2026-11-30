# ADR 0003: Keep-alive shell — pages stay mounted across tab switches

Status: accepted, 2026-11-30

## Context

The header tabs are svelte-spa-router routes, and every switch unmounted the active page: the Draw Positions sheet blanked (inputs back to 20/20, zero persistence on that page) and Do Draw dropped back to the My Draws list mid-edit. Referees flip between the two tabs constantly during an event, so the reset was the tool's most visible rough edge.

## Decision

Both pages mount for the app's lifetime behind a Shell component (`web/src/pages/Shell.svelte`, which also hosts the header); the URL hash only toggles visibility (Tailwind `hidden`). There is no Router component — Shell reads the reactive `router` singleton directly (v5 exports it with a self-registered `hashchange` listener), so the designed catch-all route would have been a no-op wrapper. Shell remembers the last Do Draw sub-route in local state, updated only while the location is inside `/draw-prep`, and aims the Do Draw tab's href at it: returning to a tab restores the exact view (list or editing) last shown, and an explicit "← Back to My Draws" naturally clears the memory because the app itself navigates to the list. The mobile Groups/KO-Chart sub-tab resets at every entry into an editing session; tab switches still keep it. No state is serialized anywhere.

## Alternatives rejected

- **Per-page persistence** (serialize sheet / last-open id / sub-tab / setup form to localStorage) — any state not hand-listed silently resets, the exact bug class being fixed; ~4 new storage keys; a serialized sheet blob would need to stay valid under future Draw.svelte UI changes (the pending scenario-sheet amendment).
- **Auto-redirect to the most-recent draw on mount** — bounce-back after a deliberate "Back to My Draws"; needs a `lastOpenId` key. The remembered sub-route achieves the same result through the app's own navigation, with clear-on-back falling out for free.
- **Scroll save/restore** — dropped by product decision: Positions returns scrolled to top; Do Draw's internal scrollers keep their offset for free.

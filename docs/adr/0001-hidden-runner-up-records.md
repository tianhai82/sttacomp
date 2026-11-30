# ADR 0001: Hidden runner-up records in saved draws and exports

Status: accepted, 2026-11-30

## Context

On the Do Draw page every group has a "Has runner-up" toggle. Unticking it used to
delete the group's runner-up record outright — NA, name and position gone, in the
saved draw half a second later. That made a stray click unrecoverable, and a late
untick also cleared another group's drawn runner-up position through the cascade
with only a 4-second warning as notice.

## Decision

Unticking a group keeps its runner-up record and releases only the position:

- The saved draw holds an unticked group's runner-up as `hasRunnerUp: false` with
  `runnerUp: { na, name, position: null }`.
- Exported JSON carries that hidden record as it is; import accepts it unchanged.
  Every existing reader of such a record already ignores it, because its position
  is empty.
- Ticking the group again brings the record back; an empty record is created only
  when the group has none at all.
- An untick that would touch a saved detail or clear another group's drawn
  position asks through a native confirm first; Cancel changes nothing.

## Alternatives rejected

- **Stash the position and restore it on re-tick** — the released slot may have
  become a bye or been taken meanwhile; picking again matches the cascade, which
  also never restores positions.
- **Undo toast** — more code than a confirm, and it only helps if the user
  notices in time.
- **A "Start draw" phase that disables the toggle** — narrows the window without
  removing the destructive untick, needs an unlock path and a new saved field.
- **Normalising hand-edited imports on import** — left as a known gap: a
  hand-edited file may contain an unticked group whose runner-up still carries a
  position; the app never writes such a file, and import runs no cascade. Revisit
  only if such files actually appear.

## Consequences

- Draw files are self-healing against stray clicks: no typed name is lost without
  a confirm.
- Exported files can contain data the UI does not show (a hidden NA and name).
  Consumers that read positions only are unaffected.
- Reverting to "delete on untick" would strand hidden records in already-saved
  draws and exported files — this shape is the compatibility surface going
  forward.

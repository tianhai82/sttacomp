# Binding review: draw-release

## Scope (`draw-10` guarding `draw-5`)

- Calls the real `releaseOppositeHalfSlots` (`Draw Positions` shared primitive) and `deriveActivePositions` (`Do Draw`) bundled from `web/src/lib/`.
- Models a 6-winner balanced round-16 draw (`baseWinners: [1, 16, 9, 8, 12, 5]`) with top-half runner-up slots in canonical base order `[4, 6, 3]`:
  - `s1_partner`: slot `6` (paired with winner `5`)
  - `s2_other_hi`: slot `3` (last non-winner-partner in base order)
  - `s3_other_lo`: slot `4` (earlier non-winner-partner in base order)
- `seed(pool)` selects any subset of those candidate slots and resets the release count.
- `release_next()` seats one more unticked winner in the bottom half (`[16, 9, 12]`) and reports the single next released slot from `Draw Positions` and from `Do Draw` (or `null` when exhausted).

## Untested paths

- `Draw.svelte` formatting of swap notes and `DrawPrep.svelte` construction of `baseWinnerPositions` are outside this pure library binding and remain covered by `Draw.feature.test.ts` and `DrawPrep.feature.test.ts`.

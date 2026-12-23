# Binding review: draw-placement

## Scope (`draw-6` guarding `draw-1`)

- Exercises the real `isInOppositeHalf`, `deriveActivePositions`, `getOccupiedPositions`, `getAvailablePositions`, and `clearInvalidRunnerUps` functions bundled from `web/src/lib/positions.ts` (which delegates to `web/src/lib/drawScenarios.ts`).
- Uses a round-8 bracket (`baseWinnerPositions: [1, 8, 5, 4]`, `baseRunnerUpPositions: [3, 6, 7, 2]`, `baseByePositions: []`) with two groups (`g1`, `g2`), each having two winner slots and two runner-up slots per half.

## Event mapping

- `place_winner(group, half)`: assigns an open slot in `half` (or keeps the group's current slot if already in `half`), runs `deriveActivePositions` + `clearInvalidRunnerUps`, and reports `winnerHalf`, `runnerUpHalf`, and whether that group's runner-up was cleared.
- `place_runner_up(group, half)`: if the group's winner is placed, filters active unoccupied runner-ups through `isInOppositeHalf(pos, winnerPos, round)` and accepts a slot in `half` only if it survives that filter.

## Untested paths

- UI confirmation dialogs (`DrawPrep.svelte` and `GroupCard.svelte`) are outside this pure library binding and remain covered by `DrawPrep.feature.test.ts`.

# draw: Knockout Draw Rules

## Intent

Define the structural and fairness invariants that govern knockout bracket calculation and interactive draw preparation in `sttacomp`.

## External Behavior

### draw-1

While a group's winner is placed in a knockout half, when a runner-up position is chosen for that group or the winner moves to another half, the draw manager shall accept a runner-up placement only in the opposite half of its group's winner and clear that group's placed runner-up position if a winner move places them in the same half.

### draw-2

When a base knockout draw is calculated for `w` winners and `r` runner-ups (`w + r > 2`), the draw calculator shall split the `w` winners across halves, quarters, eighths, sixteenths, and every power-of-2 sub-bracket down to first-round pairs so that counts in any two equal-sized sub-brackets differ by at most 1.

### draw-3

When a knockout seeding order is calculated for a power-of-2 round `R >= 4`, the draw calculator shall place the top `2^k` seeds (`2 <= 2^k <= R`) in `2^k` distinct sub-brackets of size `R / 2^k`.

### draw-4

When a base knockout draw is calculated for `w` winners and `r` runner-ups (`w + r > 2`) in the smallest power-of-2 round `R >= w + r`, the draw calculator shall assign first-round byes to every higher seed tier (`1`, `2`, `=3`, `=5`, ...) before any lower seed tier, to all winners before any runner-up, and never pair two byes against each other.

### draw-5

While groups without a runner-up are seated in a balanced `(w, w)` knockout draw, when active runner-up and bye positions are derived, `Draw Positions` and `Do Draw` shall release the exact same opposite-half runner-up slots as byes, releasing winner-partner slots in ascending winner seed-rank order before non-winner-partner slots.

## Verification

### draw-6

When `spex verify` checks group placement in a knockout draw, it shall find that the code keeps the opposite-half separation rule [[draw-1](#draw-1)] at every step it tries, reading the rule by these cases:

- permitted — runner-up placed in opposite half: group 1 winner is placed in the top half, then group 1 runner-up is requested in the bottom half; the runner-up placement is accepted in the bottom half;
- forbidden — runner-up accepted in same half as winner: group 1 winner is placed in the top half, then group 1 runner-up is requested in the top half; the runner-up placement is accepted in the top half;
- permitted — moving winner to runner-up half clears runner-up: group 1 winner is placed in the top half, group 1 runner-up is placed in the bottom half, then group 1 winner moves to the bottom half; group 1 runner-up is cleared;
- forbidden — moving winner to runner-up half leaves runner-up placed: group 1 winner is placed in the top half, group 1 runner-up is placed in the bottom half, then group 1 winner moves to the bottom half; group 1 runner-up stays placed in the bottom half.

### draw-7

When the exhaustive verification suite runs `web/src/lib/draw.verify.test.ts`, it shall find zero violations of equal dyadic winner distribution [[draw-2](#draw-2)] for every pair `1 <= w <= 256`, `0 <= r <= w`, `w + r > 2`.

### draw-8

When the exhaustive verification suite runs `web/src/lib/draw.verify.test.ts`, it shall find zero violations of maximum seed separation [[draw-3](#draw-3)] for every power-of-2 round from `4` through `512`.

### draw-9

When the exhaustive verification suite runs `web/src/lib/draw.verify.test.ts`, it shall find zero violations of winner-first, seed-tier-first bye priority and no bye-vs-bye pairing [[draw-4](#draw-4)] for every pair `1 <= w <= 256`, `0 <= r <= w`, `w + r > 2`.

### draw-10

When `spex verify` checks releasing top-half runner-up slots in a 6-winner balanced draw, it shall find that the code keeps cross-tab release consistency and winner-partner priority [[draw-5](#draw-5)] at every step it tries, reading the rule by these cases:

- permitted — winner-partner slot released first and tabs agree: one group without a runner-up is seated in the bottom half; both `Draw Positions` and `Do Draw` release only the winner-partner slot;
- forbidden — non-winner-partner slot released before winner-partner slot: one group without a runner-up is seated in the bottom half; both tabs release a non-winner-partner slot instead of the winner-partner slot;
- forbidden — tabs disagree on released slots: one group without a runner-up is seated in the bottom half; `Draw Positions` releases the winner-partner slot while `Do Draw` releases a non-winner-partner slot;
- permitted — non-winner-partner slot released once winner partners are exhausted: two groups without a runner-up are seated in the bottom half; both tabs release the winner-partner slot and the last non-winner-partner slot.

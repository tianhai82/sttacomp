// Sketch v3: evidence for bye-variants-design.md.
// Imports the REAL draw.ts (not copies) via node --experimental-strip-types.
// Demonstrates:
//   1. commutativity — the group loop in deriveActivePositions (candidates[last]
//      per group, in group order) equals per-half-count releases as sets;
//      arrays differ only when halves interleave across group order.
//   2. (6,4) is unreachable — today's count-based template releases base slots
//      that no scenario's per-half releases produce.
//   3. default-vs-today — h=⌊k/2⌋ reproduces today's template for power-of-2
//      winner counts (8 winners, missing=1..7), diverges for (5,4)/(6,5).
// Run: node --experimental-strip-types sketch-variants.mjs
import {
  calcRound,
  getSeedingOrder,
  getWinnersRunnerupsAndByes,
} from "../../../web/src/lib/draw.ts";

const templateFor = (winners, runnerups) => {
  const total = winners + runnerups;
  const round = calcRound(total);
  const pos = Array.from({ length: round }, (_, i) => i + 1);
  const seedingOrder = getSeedingOrder(pos);
  return {
    round,
    ...getWinnersRunnerupsAndByes(pos, seedingOrder, runnerups, winners, round - total),
  };
};
const isTop = (p, round) => p <= round / 2;
const asSet = (a) => [...a].sort((x, y) => x - y).join(",");
function releasePerHalf(baseRus, round, topReleases, bottomReleases) {
  const pickLast = (half, taken) => {
    const candidates = baseRus.filter((p) => (isTop(p, round) ? "top" : "bottom") === half && !taken.has(p));
    return candidates[candidates.length - 1];
  };
  const taken = new Set();
  const releasedTop = [];
  const releasedBottom = [];
  for (let i = 0; i < topReleases; i++) { const s = pickLast("top", taken); if (s === undefined) break; taken.add(s); releasedTop.push(s); }
  for (let i = 0; i < bottomReleases; i++) { const s = pickLast("bottom", taken); if (s === undefined) break; taken.add(s); releasedBottom.push(s); }
  return { releasedTop, releasedBottom, released: [...releasedTop, ...releasedBottom], left: baseRus.filter((p) => !taken.has(p)) };
}
// group loop: today's deriveActivePositions rule — groups in order, each
// unticked+placed winner takes the current last candidate of its opposite half
function groupLoop(baseRus, seatings, round) {
  const taken = new Set();
  const byes = [];
  for (const seat of seatings) {
    if (seat === null) continue; // unplaced winner -> skipped
    const half = isTop(seat, round) ? "bottom" : "top"; // releases from opposite half
    const candidates = baseRus.filter((p) => (isTop(p, round) ? "top" : "bottom") === half && !taken.has(p));
    const slot = candidates[candidates.length - 1];
    if (slot === undefined) continue;
    taken.add(slot);
    byes.push(slot);
  }
  return { byes, left: baseRus.filter((p) => !taken.has(p)) };
}

const [W, R] = [8, 8];
const base = templateFor(W, W);
const round = base.round;
console.log(`balanced base W=${W}: winners=${base.winners} rus=${base.runnerups} byes=${base.byes}`);

// 1. commutativity: representative seatings incl. interleaved halves + unplaced
const winnerSlots = base.winners;
const seatingCases = [
  { label: "2 lower", seats: [winnerSlots[1], winnerSlots[3]] },
  { label: "2 upper", seats: [winnerSlots[0], winnerSlots[2]] },
  { label: "interleaved low,high", seats: [winnerSlots[1], winnerSlots[0]] },
  { label: "interleaved high,low", seats: [winnerSlots[0], winnerSlots[1]] },
  { label: "one unplaced + 1 lower", seats: [null, winnerSlots[1]] },
];
for (const c of seatingCases) {
  const k = c.seats.filter((s) => s !== null).length;
  const topReleases = c.seats.filter((s) => s !== null && !isTop(s, round)).length;
  const bottomReleases = k - topReleases;
  const loop = groupLoop(base.runnerups, c.seats, round);
  const perHalf = releasePerHalf(base.runnerups, round, topReleases, bottomReleases);
  console.log(`seatings ${c.label}: setsEqual=${asSet(loop.byes) === asSet(perHalf.released)} loopOrder=[${loop.byes}] perHalfOrder=[${perHalf.released}]`);
}

// 2. unreachable instance (6,4): today's template released set vs scenarios
{
  const w = 6, r = 4, k = w - r;
  const b = templateFor(w, w);
  const cur = templateFor(w, r);
  const releasedToday = b.runnerups.filter((p) => !cur.runnerups.includes(p) && !b.byes.includes(p));
  const halves = { top: b.winners.filter((p) => isTop(p, b.round)).length, bottom: b.winners.filter((p) => !isTop(p, b.round)).length };
  console.log(`\n(6,4) todayTemplate byes=${cur.byes} rus=${cur.runnerups} -> releasedToday={${asSet(releasedToday)}}`);
  for (let h = 0; h <= k; h++) {
    if (k - h > halves.top || h > halves.bottom) continue;
    const s = releasePerHalf(b.runnerups, b.round, k - h, h);
    console.log(`  scenario h=${h}: released={${asSet(s.released)}} matchesToday=${asSet(s.released) === asSet(releasedToday)}`);
  }
}

// 3. default-vs-today: power-of-2 vs odd winner counts
console.log("");
for (const [w, r] of [[8, 7], [8, 6], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [5, 4], [6, 5]]) {
  const k = w - r;
  const b = templateFor(w, w);
  const cur = templateFor(w, r);
  const releasedToday = b.runnerups.filter((p) => !cur.runnerups.includes(p) && !b.byes.includes(p));
  const halves = { top: b.winners.filter((p) => isTop(p, b.round)).length, bottom: b.winners.filter((p) => !isTop(p, b.round)).length };
  const hLo = Math.max(0, k - halves.bottom), hHi = Math.min(k, halves.top);
  const hDef = Math.min(Math.max(Math.floor(k / 2), hLo), hHi);
  const def = releasePerHalf(b.runnerups, b.round, k - hDef, hDef);
  const match = asSet(def.released) === asSet(releasedToday);
  const reachable = [];
  for (let h = hLo; h <= hHi; h++) {
    const s = releasePerHalf(b.runnerups, b.round, k - h, h);
    if (asSet(s.released) === asSet(releasedToday)) reachable.push(h);
  }
  console.log(`(${w},${r}) k=${k} defaultH=${hDef} todayMatchesDefault=${match} todayReachableByH=[${reachable}] todayReleased={${asSet(releasedToday)}}`);
}

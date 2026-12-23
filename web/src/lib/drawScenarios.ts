// web/src/lib/drawScenarios.ts
// Shared release rule for the knockout draw's runner-up slots: a group without
// a runner-up releases one opposite-half slot as a bye, releasing slots paired
// with a winner first (in ascending winner seed-rank order), then any remaining
// non-winner-partner slots in reverse base-array order.
// Both the 'Do Draw' tab (via positions.ts) and the 'Draw Positions' tab
// (scenarios) compute through this primitive so their numbers cannot drift.
import type { DrawResult } from "./calculateDraw";

/** Top half of a round: positions 1..round/2. Single definition of the boundary. */
export function isTopHalf(pos: number, round: number): boolean {
  return pos <= round / 2;
}

function partner(pos: number): number {
  return pos % 2 === 0 ? pos - 1 : pos + 1;
}

export interface ReleaseResult {
  /** Remaining active runner-up slots, in base-array order. */
  runnerups: number[];
  /** Released slots from the top half, in release sequence (last candidate first). */
  releasedTop: number[];
  /** Released slots from the bottom half, in release sequence. */
  releasedBottom: number[];
  /** All released slots: top sequence followed by bottom sequence. */
  released: number[];
}

function releaseFromHalf(
  sublist: number[],
  count: number,
  winnerRank: Map<number, number>
): { released: number[]; kept: Set<number> } {
  const winnerPartners: number[] = [];
  const others: number[] = [];
  for (const slot of sublist) {
    if (winnerRank.has(partner(slot))) {
      winnerPartners.push(slot);
    } else {
      others.push(slot);
    }
  }
  winnerPartners.sort((a, b) => winnerRank.get(partner(a))! - winnerRank.get(partner(b))!);
  others.reverse();
  const ordered = [...winnerPartners, ...others];

  const n = Math.min(count, ordered.length);
  const released = ordered.slice(0, n);
  const kept = new Set<number>(sublist);
  for (const slot of released) {
    kept.delete(slot);
  }
  return { released, kept };
}

/**
 * Releases per-half counts of runner-up slots as byes.
 * Within each half, slots paired with a winner are released first in ascending
 * seed-rank order (`baseWinners` order), followed by remaining non-winner-partner
 * slots in reverse base-array order.
 * Release counts are clamped to what each half holds; slots never duplicate.
 */
export function releaseOppositeHalfSlots(
  baseRunnerups: number[],
  round: number,
  topReleases: number,
  bottomReleases: number,
  baseWinners: number[]
): ReleaseResult {
  const winnerRank = new Map<number, number>();
  for (let i = 0; i < baseWinners.length; i++) {
    winnerRank.set(baseWinners[i], i);
  }
  const top = baseRunnerups.filter((p) => isTopHalf(p, round));
  const bottom = baseRunnerups.filter((p) => !isTopHalf(p, round));
  const topResult = releaseFromHalf(top, topReleases, winnerRank);
  const bottomResult = releaseFromHalf(bottom, bottomReleases, winnerRank);
  const kept = new Set([...topResult.kept, ...bottomResult.kept]);
  return {
    runnerups: baseRunnerups.filter((p) => kept.has(p)),
    releasedTop: topResult.released,
    releasedBottom: bottomResult.released,
    released: [...topResult.released, ...bottomResult.released],
  };
}

// Scenario sheets ------------------------------------------------------------

export interface DrawScenario {
  /** Runner-up-less winners drawn to the upper half in this scenario (h). */
  upperCount: number;
  round: number;
  /** Winner slots — identical across scenarios. */
  winners: number[];
  /** Runner-up slots that stay drawable in this scenario, in base-array order. */
  runnerups: number[];
  /** Base byes plus the released runner-up slots, in base order. */
  byes: number[];
}

/**
 * One scenario per feasible half-distribution of the runner-up-less winners:
 * h of them in the upper half means h releases from the bottom runner-up
 * sublist and missing−h from the top sublist. The feasible range is bounded by
 * the winner slots each half holds, so every scenario is a legal draw.
 *
 * Capacity invariant: each half of a balanced base holds at least as many
 * runner-up slots as the opposite half holds winner slots (draw.ts's bye
 * prefixes alternate halves, and its redraw fallback keeps the split even), so
 * no feasible scenario ever clamps — the partition tests pin the bye-count
 * formula that would fail first if a future base broke this.
 */
export function buildDrawScenarios(base: DrawResult, missing: number): DrawScenario[] {
  const half = base.rounds / 2;
  const topWinners = base.winners.filter((p) => isTopHalf(p, base.rounds)).length;
  const bottomWinners = base.winners.length - topWinners;
  const hLo = Math.max(0, missing - bottomWinners);
  const hHi = Math.min(missing, topWinners);
  const scenarios: DrawScenario[] = [];
  for (let h = hLo; h <= hHi; h++) {
    const result = releaseOppositeHalfSlots(base.runnerups, base.rounds, missing - h, h, base.winners);
    scenarios.push({
      upperCount: h,
      round: base.rounds,
      winners: [...base.winners],
      runnerups: result.runnerups,
      byes: [...base.byes, ...result.released],
    });
  }
  return scenarios;
}

/**
 * Index of the scenario a referee sees first: the most even split of the
 * runner-up-less winners across halves. For power-of-2 winner counts this is
 * exactly the sheet the old count-based template printed.
 */
export function defaultScenarioIndex(scenarios: DrawScenario[], missing: number): number {
  const target = Math.floor(missing / 2);
  let best = 0;
  for (let i = 1; i < scenarios.length; i++) {
    if (Math.abs(scenarios[i].upperCount - target) < Math.abs(scenarios[best].upperCount - target)) {
      best = i;
    }
  }
  return best;
}

/** Referee-facing wording for a scenario selector option. */
export function scenarioLabel(scenario: DrawScenario, missing: number): string {
  if (missing <= 1) {
    return scenario.upperCount === 0
      ? "Winner without runner-up drawn to the lower half"
      : "Winner without runner-up drawn to the upper half";
  }
  return `${scenario.upperCount} of ${missing} winners without runner-up in the upper half`;
}

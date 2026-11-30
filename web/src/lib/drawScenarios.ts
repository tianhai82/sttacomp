// web/src/lib/drawScenarios.ts
// Shared release rule for the knockout draw's runner-up slots: a group without
// a runner-up releases one opposite-half slot as a bye, taking the last
// remaining candidate of that half's sublist (base-array order) first.
// Both the 'Do Draw' tab (via positions.ts) and the 'Draw Positions' tab
// (scenarios) compute through this primitive so their numbers cannot drift.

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

function releaseFromHalf(sublist: number[], count: number): { released: number[]; kept: Set<number> } {
  const released: number[] = [];
  const kept = new Set<number>(sublist);
  const n = Math.min(count, sublist.length);
  for (let i = 0; i < n; i++) {
    const slot = sublist[sublist.length - 1 - i];
    released.push(slot);
    kept.delete(slot);
  }
  return { released, kept };
}

/**
 * Releases per-half counts of runner-up slots as byes, taking the last
 * remaining candidate of each half's sublist in base-array order first.
 * Release counts are clamped to what each half holds; slots never duplicate.
 */
export function releaseOppositeHalfSlots(
  baseRunnerups: number[],
  round: number,
  topReleases: number,
  bottomReleases: number
): ReleaseResult {
  void round; // half membership derives from the slots themselves; round is carried for call-site clarity
  const top = baseRunnerups.filter((p) => p <= round / 2);
  const bottom = baseRunnerups.filter((p) => p > round / 2);
  const topResult = releaseFromHalf(top, topReleases);
  const bottomResult = releaseFromHalf(bottom, bottomReleases);
  const kept = new Set([...topResult.kept, ...bottomResult.kept]);
  return {
    runnerups: baseRunnerups.filter((p) => kept.has(p)),
    releasedTop: topResult.released,
    releasedBottom: bottomResult.released,
    released: [...topResult.released, ...bottomResult.released],
  };
}

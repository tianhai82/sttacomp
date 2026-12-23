// web/src/lib/draw.verify.test.ts
// Exhaustive formal-style verification of the knockout draw calculation
// for all group counts up to MAX_GROUPS = 256.
import { describe, it, expect } from "vitest";
import {
  calcRound,
  getSeedingOrder,
  getWinnersRunnerupsAndByes,
} from "./draw";
import {
  buildDrawScenarios,
  isTopHalf,
} from "./drawScenarios";

const MAX_GROUPS = 256;

function partner(pos: number): number {
  return pos % 2 === 0 ? pos - 1 : pos + 1;
}

function seedTier(index0: number): number {
  const n = index0 + 1;
  if (n <= 2) return n;
  return Math.pow(2, Math.floor(Math.log2(n - 1))) + 1;
}

function runBaseDraw(w: number, r: number) {
  const rounds = calcRound(w + r);
  const byesCount = rounds - w - r;
  const pos = Array.from({ length: rounds }, (_, i) => i + 1);
  const seedingOrder = getSeedingOrder(pos);
  const { winners, runnerups, byes } = getWinnersRunnerupsAndByes(
    pos,
    seedingOrder,
    r,
    w,
    byesCount
  );
  return { rounds, winners, runnerups, byes };
}

/**
 * Computes max(count) - min(count) across every dyadic block level:
 * halves (round/2), quarters (round/4), eighths (round/8), ..., pairs (2).
 */
function maxDyadicImbalance(
  round: number,
  slots: number[]
): { maxDiff: number; worstBlockSize: number } {
  let maxDiff = 0;
  let worstBlockSize = 0;
  for (let blockSize = round / 2; blockSize >= 2; blockSize /= 2) {
    const numBlocks = round / blockSize;
    const counts = new Int32Array(numBlocks);
    for (let i = 0; i < slots.length; i++) {
      counts[Math.floor((slots[i] - 1) / blockSize)]++;
    }
    let min = counts[0];
    let max = counts[0];
    for (let i = 1; i < numBlocks; i++) {
      const c = counts[i];
      if (c < min) min = c;
      if (c > max) max = c;
    }
    const diff = max - min;
    if (diff > maxDiff) {
      maxDiff = diff;
      worstBlockSize = blockSize;
    }
  }
  return { maxDiff, worstBlockSize };
}

describe(`exhaustive draw verification (1 <= winners <= ${MAX_GROUPS})`, () => {
  it("verifies base draw invariants for every (w, r) pair with w + r > 2", () => {
    let checked = 0;

    for (let w = 1; w <= MAX_GROUPS; w++) {
      for (let r = 0; r <= w; r++) {
        if (w + r <= 2) continue;
        checked++;

        const { rounds, winners, runnerups, byes } = runBaseDraw(w, r);

        // 1. Smallest power of 2 >= w + r
        if ((rounds & (rounds - 1)) !== 0 || rounds < w + r || rounds / 2 >= w + r) {
          throw new Error(`Invalid round size for w=${w}, r=${r}: got ${rounds}`);
        }

        // 2. Exact cardinalities & disjoint partition of 1..rounds
        if (
          winners.length !== w ||
          runnerups.length !== r ||
          byes.length !== rounds - w - r
        ) {
          throw new Error(
            `Bad cardinalities for w=${w}, r=${r}: (${winners.length}, ${runnerups.length}, ${byes.length}) in round ${rounds}`
          );
        }

        const seen = new Uint8Array(rounds + 1);
        const byeMask = new Uint8Array(rounds + 1);
        for (let i = 0; i < winners.length; i++) {
          const p = winners[i];
          if (p < 1 || p > rounds || seen[p]) {
            throw new Error(`Duplicate/out-of-range winner slot ${p} for w=${w}, r=${r}`);
          }
          seen[p] = 1;
        }
        for (let i = 0; i < runnerups.length; i++) {
          const p = runnerups[i];
          if (p < 1 || p > rounds || seen[p]) {
            throw new Error(`Duplicate/out-of-range runner-up slot ${p} for w=${w}, r=${r}`);
          }
          seen[p] = 1;
        }
        for (let i = 0; i < byes.length; i++) {
          const p = byes[i];
          if (p < 1 || p > rounds || seen[p]) {
            throw new Error(`Duplicate/out-of-range bye slot ${p} for w=${w}, r=${r}`);
          }
          seen[p] = 1;
          byeMask[p] = 1;
        }

        // 3. Bye priority: no runner-up gets a bye while any winner lacks one
        let allWinnersHaveBye = true;
        for (let i = 0; i < winners.length; i++) {
          if (!byeMask[partner(winners[i])]) {
            allWinnersHaveBye = false;
            break;
          }
        }
        if (!allWinnersHaveBye) {
          for (let i = 0; i < runnerups.length; i++) {
            if (byeMask[partner(runnerups[i])]) {
              throw new Error(
                `Runner-up ${runnerups[i]} got a bye before all winners for w=${w}, r=${r} (round ${rounds})`
              );
            }
          }
        }

        // 3b. Seed-tier-first bye priority: every higher seed tier (1, 2, =3, =5, ...)
        //     must receive a first-round bye before any lower seed tier does.
        let highestTierWithoutBye = Infinity;
        for (let i = 0; i < winners.length; i++) {
          const tier = seedTier(i);
          if (!byeMask[partner(winners[i])] && tier < highestTierWithoutBye) {
            highestTierWithoutBye = tier;
          }
        }
        for (let i = 0; i < winners.length; i++) {
          const tier = seedTier(i);
          if (byeMask[partner(winners[i])] && tier > highestTierWithoutBye) {
            throw new Error(
              `Seed tier ${tier} got a bye while tier ${highestTierWithoutBye} lacked one for w=${w}, r=${r} (round ${rounds})`
            );
          }
        }

        // 4. No bye-vs-bye first-round pair
        for (let i = 0; i < byes.length; i++) {
          if (byeMask[partner(byes[i])]) {
            throw new Error(
              `Bye-vs-bye (${byes[i]} vs ${partner(byes[i])}) for w=${w}, r=${r} (round ${rounds})`
            );
          }
        }

        // 5. Perfect recursive dyadic balance (diff <= 1) for winners and byes
        const wb = maxDyadicImbalance(rounds, winners);
        if (wb.maxDiff > 1) {
          throw new Error(
            `Winners imbalanced (diff=${wb.maxDiff}, blockSize=${wb.worstBlockSize}) for w=${w}, r=${r} (round ${rounds})`
          );
        }
        const bb = maxDyadicImbalance(rounds, byes);
        if (bb.maxDiff > 1) {
          throw new Error(
            `Byes imbalanced (diff=${bb.maxDiff}, blockSize=${bb.worstBlockSize}) for w=${w}, r=${r} (round ${rounds})`
          );
        }

        // 6. Runner-up dyadic imbalance is mathematically forced to reach 2 when
        //    winners & byes pile their extra slot into the same block (e.g. w=3, r=2),
        //    but must never exceed 2 at any block level.
        const rb = maxDyadicImbalance(rounds, runnerups);
        if (rb.maxDiff > 2) {
          throw new Error(
            `Runner-ups imbalanced beyond 2 (diff=${rb.maxDiff}, blockSize=${rb.worstBlockSize}) for w=${w}, r=${r} (round ${rounds})`
          );
        }
      }
    }

    // 1 <= w <= 256, 0 <= r <= w, excluding (1,0), (1,1), (2,0)
    expect(checked).toBe(33149);
  }, 30000);

  it("verifies maximum seed separation for every power-of-2 round from 4 through 512", () => {
    for (const round of [4, 8, 16, 32, 64, 128, 256, 512]) {
      const pos = Array.from({ length: round }, (_, i) => i + 1);
      const seeds = getSeedingOrder(pos);
      expect(new Set(seeds).size).toBe(round);

      for (let k = 2; k <= round; k *= 2) {
        const blockSize = round / k;
        const seenBlocks = new Set<number>();
        for (let i = 0; i < k; i++) {
          const block = Math.floor((seeds[i] - 1) / blockSize);
          if (seenBlocks.has(block)) {
            throw new Error(
              `Seed separation violated for round=${round}, k=${k}, seedIndex=${i} (slot ${seeds[i]}) duplicated block ${block}`
            );
          }
          seenBlocks.add(block);
        }
      }
    }
  });

  it("verifies scenario partition, non-clamping, and Hall feasibility up to 256 groups", () => {
    let scenarioCount = 0;

    for (let w = 2; w <= MAX_GROUPS; w++) {
      const base = runBaseDraw(w, w);
      const baseTopW = base.winners.filter((p) => isTopHalf(p, base.rounds)).length;
      const baseBotW = w - baseTopW;
      const baseTopR = base.runnerups.filter((p) => isTopHalf(p, base.rounds)).length;
      const baseBotR = base.runnerups.length - baseTopR;

      for (let r = 1; r < w; r++) {
        const missing = w - r;
        const scenarios = buildDrawScenarios(base, missing);
        if (scenarios.length === 0) {
          throw new Error(`No scenarios generated for w=${w}, r=${r}`);
        }

        for (let si = 0; si < scenarios.length; si++) {
          const s = scenarios[si];
          scenarioCount++;
          const h = s.upperCount;
          const topReleases = missing - h;
          const botReleases = h;

          // 1. No clamping in releaseOppositeHalfSlots
          if (topReleases > baseTopR || botReleases > baseBotR) {
            throw new Error(
              `Scenario clamped for w=${w}, r=${r}, h=${h}: top=${topReleases}/${baseTopR}, bot=${botReleases}/${baseBotR}`
            );
          }

          // 2. Exact cardinalities & disjoint partition
          if (
            s.winners.length !== w ||
            s.runnerups.length !== r ||
            s.byes.length !== s.round - w - r
          ) {
            throw new Error(
              `Bad scenario cardinalities for w=${w}, r=${r}, h=${h}`
            );
          }

          const seen = new Uint8Array(s.round + 1);
          for (let i = 0; i < s.winners.length; i++) {
            const p = s.winners[i];
            if (seen[p]) throw new Error(`Duplicate slot ${p} in scenario w=${w}, r=${r}, h=${h}`);
            seen[p] = 1;
          }
          let sTopR = 0;
          for (let i = 0; i < s.runnerups.length; i++) {
            const p = s.runnerups[i];
            if (seen[p]) throw new Error(`Duplicate slot ${p} in scenario w=${w}, r=${r}, h=${h}`);
            seen[p] = 1;
            if (isTopHalf(p, s.round)) sTopR++;
          }
          for (let i = 0; i < s.byes.length; i++) {
            const p = s.byes[i];
            if (seen[p]) throw new Error(`Duplicate slot ${p} in scenario w=${w}, r=${r}, h=${h}`);
            seen[p] = 1;
          }

          // 3. Hall's condition: remaining winners with runner-ups in each half
          //    can always be matched to remaining runner-up slots in the opposite half
          const sBotR = s.runnerups.length - sTopR;
          if (baseTopW - h > sBotR || baseBotW - (missing - h) > sTopR) {
            throw new Error(
              `Hall condition violated for w=${w}, r=${r}, h=${h}`
            );
          }

          // 4. Equal-split scenarios (h in {floor(m/2), ceil(m/2)}):
          //    - When shrinkable (w + r <= base.rounds / 2), EVERY player gets a bye
          //      (so dropping Round 1 is strictly equivalent to a smaller bracket).
          //    - When NOT shrinkable, there must be ZERO bye-vs-bye pairs.
          //    - Perfect dyadic bye balance (diff <= 1 across halves -> pairs).
          //    - Per-half winner-first bye priority: within each half, no runner-up
          //      may have a bye while any winner in that same half lacks one.
          const isEqualSplit =
            h === Math.floor(missing / 2) || h === Math.ceil(missing / 2);
          if (isEqualSplit) {
            const byeMask = new Uint8Array(s.round + 1);
            for (let i = 0; i < s.byes.length; i++) byeMask[s.byes[i]] = 1;

            if (w + r <= base.rounds / 2) {
              for (let i = 0; i < s.winners.length; i++) {
                if (!byeMask[partner(s.winners[i])]) {
                  throw new Error(
                    `Shrinkable equal-split scenario leaves winner ${s.winners[i]} without a bye (w=${w}, r=${r}, h=${h})`
                  );
                }
              }
              for (let i = 0; i < s.runnerups.length; i++) {
                if (!byeMask[partner(s.runnerups[i])]) {
                  throw new Error(
                    `Shrinkable equal-split scenario leaves runner-up ${s.runnerups[i]} without a bye (w=${w}, r=${r}, h=${h})`
                  );
                }
              }
            } else {
              for (let i = 0; i < s.byes.length; i++) {
                if (byeMask[partner(s.byes[i])]) {
                  throw new Error(
                    `Non-shrinkable equal-split scenario has bye-vs-bye (${s.byes[i]} vs ${partner(s.byes[i])}) for w=${w}, r=${r}, h=${h}`
                  );
                }
              }
            }

            const byeImb = maxDyadicImbalance(s.round, s.byes);
            if (byeImb.maxDiff > 1) {
              throw new Error(
                `Equal-split scenario byes imbalanced (diff=${byeImb.maxDiff}, blockSize=${byeImb.worstBlockSize}) for w=${w}, r=${r}, h=${h}`
              );
            }

            let topWinnerMissingBye = false;
            let botWinnerMissingBye = false;
            for (let i = 0; i < s.winners.length; i++) {
              const wp = s.winners[i];
              if (!byeMask[partner(wp)]) {
                if (isTopHalf(wp, s.round)) topWinnerMissingBye = true;
                else botWinnerMissingBye = true;
              }
            }
            if (topWinnerMissingBye || botWinnerMissingBye) {
              for (let i = 0; i < s.runnerups.length; i++) {
                const rp = s.runnerups[i];
                if (byeMask[partner(rp)]) {
                  const inTop = isTopHalf(rp, s.round);
                  if ((inTop && topWinnerMissingBye) || (!inTop && botWinnerMissingBye)) {
                    throw new Error(
                      `Per-half bye priority violated: runner-up ${rp} has bye while a winner in the same half lacks one (w=${w}, r=${r}, h=${h})`
                    );
                  }
                }
              }
            }
          }
        }
      }
    }

    expect(scenarioCount).toBeGreaterThan(1000000);
  }, 60000);
});

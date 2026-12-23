import { describe, it, expect } from "vitest";
import {
  releaseOppositeHalfSlots,
  buildDrawScenarios,
  defaultScenarioIndex,
  scenarioLabel,
} from "./drawScenarios";
import { calculateDraws } from "./calculateDraw";

// Balanced base for 8 winners (winners + winners runner-up slots, round 16)
const BASE_8_WINNERS = [1, 16, 9, 8, 12, 5, 13, 4];
const BASE_8 = [11, 6, 14, 3, 10, 7, 15, 2];
const BASE_5_WINNERS = [1, 16, 9, 8, 12];
const ROUND_16 = 16;

describe("releaseOppositeHalfSlots", () => {
  it("releases winner partners in seed-rank order within each half", () => {
    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 4, 0, BASE_8_WINNERS);
    // top-half winners by seed rank: 1 (idx 0) -> 2, 8 (idx 3) -> 7, 5 (idx 5) -> 6, 4 (idx 7) -> 3
    expect(result.releasedTop).toEqual([2, 7, 6, 3]);
    expect(result.releasedBottom).toEqual([]);
    expect(result.released).toEqual([2, 7, 6, 3]);
    expect(result.runnerups).toEqual([11, 14, 10, 15]);
  });

  it("releases winner-partner slots before non-winner-partner slots (6 winners, round 16)", () => {
    const base6Winners = [1, 16, 9, 8, 12, 5];
    const base6Runnerups = [13, 4, 11, 6, 14, 3];
    // top-half runner-ups: [4, 6, 3]. Only 6 is paired with a winner (5); 3 and 4 are non-winner-partners.
    const one = releaseOppositeHalfSlots(base6Runnerups, 16, 1, 0, base6Winners);
    expect(one.releasedTop).toEqual([6]);
    expect(one.runnerups).toEqual([13, 4, 11, 14, 3]);

    const two = releaseOppositeHalfSlots(base6Runnerups, 16, 2, 0, base6Winners);
    expect(two.releasedTop).toEqual([6, 3]);
    expect(two.runnerups).toEqual([13, 4, 11, 14]);
  });

  it("releases from both halves independently", () => {
    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 1, 2, BASE_8_WINNERS);
    expect(result.releasedTop).toEqual([2]);
    expect(result.releasedBottom).toEqual([15, 10]);
    expect(result.released).toEqual([2, 15, 10]);
    expect([...result.runnerups].sort((a, b) => a - b)).toEqual([3, 6, 7, 11, 14]);
  });

  it("never releases more than a half holds", () => {
    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 99, 0, BASE_8_WINNERS);
    expect(new Set(result.released)).toEqual(new Set([6, 3, 7, 2]));
    expect(result.released).toHaveLength(4);
    expect(result.runnerups).toHaveLength(4);
  });

  it("clamps the bottom half symmetrically on over-capacity", () => {
    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 0, 99, BASE_8_WINNERS);
    expect(new Set(result.released)).toEqual(new Set([11, 14, 10, 15]));
    expect(result.released).toHaveLength(4);
    expect(result.runnerups).toHaveLength(4);
  });

  it("leaves a half untouched at zero releases", () => {
    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 0, 0, BASE_8_WINNERS);
    expect(result.released).toEqual([]);
    expect(result.runnerups).toEqual(BASE_8);
  });

  it("handles a base list from an odd bracket (5 winners, round 16)", () => {
    const base5 = [5, 13, 4, 6, 14];
    const result = releaseOppositeHalfSlots(base5, 16, 1, 0, BASE_5_WINNERS);
    expect(result.releasedTop).toEqual([6]);
    expect(result.runnerups).toEqual([5, 13, 4, 14]);
  });
});

// Scenario builder ----------------------------------------------------------

async function balancedBase(winners: number) {
  return calculateDraws({ winners, runnerups: winners });
}

describe("buildDrawScenarios", () => {
  it("8 winners, missing 1: two scenarios with byes {2} and {15}", async () => {
    const scenarios = buildDrawScenarios(await balancedBase(8), 1);
    expect(scenarios.map((s) => s.upperCount)).toEqual([0, 1]);
    expect(new Set(scenarios[0].byes)).toEqual(new Set([2]));
    expect(new Set(scenarios[0].runnerups)).toEqual(new Set([11, 6, 14, 3, 10, 15, 7]));
    expect(new Set(scenarios[1].byes)).toEqual(new Set([15]));
    expect(new Set(scenarios[1].runnerups)).toEqual(new Set([11, 6, 14, 3, 10, 7, 2]));
  });

  it("8 winners, missing 2: three scenarios with byes {2,7}, {2,15}, {10,15}", async () => {
    const scenarios = buildDrawScenarios(await balancedBase(8), 2);
    expect(scenarios.map((s) => s.upperCount)).toEqual([0, 1, 2]);
    expect(new Set(scenarios[0].byes)).toEqual(new Set([2, 7]));
    expect(new Set(scenarios[1].byes)).toEqual(new Set([2, 15]));
    expect(new Set(scenarios[2].byes)).toEqual(new Set([10, 15]));
  });

  it("8 winners, missing 6: h bounded to the feasible winner halves {2,3,4}", async () => {
    const scenarios = buildDrawScenarios(await balancedBase(8), 6);
    expect(scenarios.map((s) => s.upperCount)).toEqual([2, 3, 4]);
    for (const s of scenarios) expect(s.byes).toHaveLength(6);
  });

  it("5 winners (bracket larger than twice the winners): missing 1 and 2 stay on the balanced round", async () => {
    const base = await balancedBase(5);
    expect(base.rounds).toBe(16);
    expect(buildDrawScenarios(base, 1).map((s) => s.upperCount)).toEqual([0, 1]);
    expect(buildDrawScenarios(base, 2).map((s) => s.upperCount)).toEqual([0, 1, 2]);
  });

  it("every scenario carries h and round, and its lists partition the round with the winners", async () => {
    for (const [w, r] of [[8, 7], [8, 2], [5, 4], [16, 12]] as const) {
      const base = await balancedBase(w);
      for (const s of buildDrawScenarios(base, w - r)) {
        expect(s.round).toBe(base.rounds);
        const all = [...s.winners, ...s.runnerups, ...s.byes];
        expect(new Set(all).size).toBe(base.rounds);
        expect(s.byes).toHaveLength(base.rounds - w - r);
      }
    }
  });
});

// Default selection and labels ----------------------------------------------

describe("defaultScenarioIndex", () => {
  it("picks the most even split (⌊missing/2⌋ clamped) for 8 winners", async () => {
    const base = await balancedBase(8);
    for (let missing = 1; missing <= 6; missing++) {
      const scenarios = buildDrawScenarios(base, missing);
      const h = scenarios[defaultScenarioIndex(scenarios, missing)].upperCount;
      const hLo = Math.max(0, missing - 4);
      const hHi = Math.min(missing, 4);
      expect(h).toBe(Math.min(Math.max(Math.floor(missing / 2), hLo), hHi));
    }
  });

  it("for missing 1..4 with 8 winners the default scenario equals today's count-based template (as sets)", async () => {
    for (let missing = 1; missing <= 4; missing++) {
      const base = await balancedBase(8);
      const scenarios = buildDrawScenarios(base, missing);
      const chosen = scenarios[defaultScenarioIndex(scenarios, missing)];
      const today = await calculateDraws({ winners: 8, runnerups: 8 - missing });
      expect(new Set(chosen.byes)).toEqual(new Set(today.byes));
      expect(new Set(chosen.runnerups)).toEqual(new Set(today.runnerups));
    }
  });
});

describe("scenarioLabel", () => {
  it("names the half for a single missing runner-up", () => {
    const scenarios = buildDrawScenarios(
      { rounds: 16, winners: [1, 16, 9, 8, 12, 5, 13, 4], runnerups: [11, 6, 14, 3, 10, 7, 15, 2], byes: [] },
      1
    );
    expect(scenarioLabel(scenarios[0], 1)).toBe("Winner without runner-up drawn to the lower half");
    expect(scenarioLabel(scenarios[1], 1)).toBe("Winner without runner-up drawn to the upper half");
  });

  it("counts the upper-half winners for several missing runner-ups", () => {
    const scenarios = buildDrawScenarios(
      { rounds: 16, winners: [1, 16, 9, 8, 12, 5, 13, 4], runnerups: [11, 6, 14, 3, 10, 7, 15, 2], byes: [] },
      4
    );
    expect(scenarioLabel(scenarios[2], 4)).toBe("2 of 4 winners without runner-up in the upper half");
  });
});

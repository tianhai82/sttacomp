import { describe, it, expect } from "vitest";
import { releaseOppositeHalfSlots, buildDrawScenarios } from "./drawScenarios";
import { calculateDraws } from "./calculateDraw";

// Balanced base for 8 winners (winners + winners runner-up slots, round 16)
const BASE_8 = [11, 6, 14, 3, 10, 7, 15, 2];
const ROUND_16 = 16;

describe("releaseOppositeHalfSlots", () => {
  it("releases the last candidates of each half's sublist in base-array order", () => {
    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 4, 0);
    // top sublist in base order: [6, 3, 7, 2] — release sequence 2, 7, 3, 6
    expect(result.releasedTop).toEqual([2, 7, 3, 6]);
    expect(result.releasedBottom).toEqual([]);
    expect(result.released).toEqual([2, 7, 3, 6]);
    expect(result.runnerups).toEqual([11, 14, 10, 15]);
  });

  it("releases from both halves independently", () => {
    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 1, 2);
    expect(result.releasedTop).toEqual([2]);
    expect(result.releasedBottom).toEqual([15, 10]);
    expect(result.released).toEqual([2, 15, 10]);
    expect([...result.runnerups].sort((a, b) => a - b)).toEqual([3, 6, 7, 11, 14]);
  });

  it("never releases more than a half holds", () => {
    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 99, 0);
    expect(new Set(result.released)).toEqual(new Set([6, 3, 7, 2]));
    expect(result.released).toHaveLength(4);
    expect(result.runnerups).toHaveLength(4);
  });

  it("leaves a half untouched at zero releases", () => {
    const result = releaseOppositeHalfSlots(BASE_8, ROUND_16, 0, 0);
    expect(result.released).toEqual([]);
    expect(result.runnerups).toEqual(BASE_8);
  });

  it("handles a base list from an odd bracket (5 winners, round 16)", () => {
    const base5 = [5, 13, 4, 6, 14];
    const result = releaseOppositeHalfSlots(base5, 16, 1, 0);
    expect(result.releasedTop).toEqual([6]);
    expect(result.runnerups).toEqual([5, 13, 4, 14]);
  });
});

// Scenario builder ----------------------------------------------------------

async function balancedBase(winners: number) {
  const data = await calculateDraws({ winners, runnerups: winners });
  return { winners: data.winners, runnerups: data.runnerups, byes: data.byes, round: data.rounds };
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
    expect(base.round).toBe(16);
    expect(buildDrawScenarios(base, 1).map((s) => s.upperCount)).toEqual([0, 1]);
    expect(buildDrawScenarios(base, 2).map((s) => s.upperCount)).toEqual([0, 1, 2]);
  });

  it("every scenario carries h and round, and its lists partition the round with the winners", async () => {
    for (const [w, r] of [[8, 7], [8, 2], [5, 4], [16, 12]] as const) {
      const base = await balancedBase(w);
      for (const s of buildDrawScenarios(base, w - r)) {
        expect(s.round).toBe(base.round);
        const all = [...s.winners, ...s.runnerups, ...s.byes];
        expect(new Set(all).size).toBe(base.round);
        expect(s.byes).toHaveLength(base.round - w - r);
      }
    }
  });
});

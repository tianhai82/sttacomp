import { describe, it, expect } from "vitest";
import { releaseOppositeHalfSlots } from "./drawScenarios";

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

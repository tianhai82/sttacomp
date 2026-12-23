// web/src/lib/consistency.feature.test.ts
// Cross-tab consistency: the 'Draw Positions' scenario sheets and the 'Do Draw'
// cascade (deriveActivePositions) must agree for every fully-seated draw —
// sheet numbers are only trustworthy if they are legal Do Draw dropdown numbers.
import { describe, it, expect } from "vitest";
import { calculateDraws } from "./calculateDraw";
import { buildDrawScenarios, defaultScenarioIndex } from "./drawScenarios";
import { deriveActivePositions } from "./positions";
import type { DrawPrepState } from "./types";

const PAIRS = [
  [3, 2],
  [6, 5],
  [6, 4],
  [8, 7],
  [8, 6],
  [8, 2],
  [5, 4],
  [5, 3],
  [16, 12],
  [20, 19],
] as const;

async function balancedBase(winners: number) {
  return calculateDraws({ winners, runnerups: winners });
}

// A fully-seated Do Draw state: k runner-up-less groups seated so that h of
// them occupy upper-half winner slots, choosing WHICH seats via the given
// subsets (releases commute per half, so any h-matching seats give the same
// end state — but the exhaustive test below enumerates them all anyway).
function seatedState(base: Awaited<ReturnType<typeof balancedBase>>, untickedSeats: number[]): DrawPrepState {
  const unticked = new Set(untickedSeats);
  const groups = base.winners.map((pos) => ({
    winner: { na: "", name: "", position: pos },
    hasRunnerUp: !unticked.has(pos),
    runnerUp: null,
  }));
  return {
    id: "consistency",
    createdAt: Date.now(),
    numGroups: groups.length,
    groups,
    eventName: "",
    round: base.rounds,
    baseWinnerPositions: base.winners,
    baseRunnerUpPositions: base.runnerups,
    baseByePositions: base.byes,
  };
}

function combinations(arr: number[], k: number): number[][] {
  const out: number[][] = [];
  const combo: number[] = [];
  const walk = (start: number) => {
    if (combo.length === k) {
      out.push([...combo]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      walk(i + 1);
      combo.pop();
    }
  };
  walk(0);
  return out;
}

const asSet = (xs: number[]) => new Set(xs);

describe("Draw Positions scenarios match the Do Draw cascade", () => {
  for (const [winners, runnerups] of PAIRS) {
    it(`(${winners},${runnerups}): every scenario equals deriveActivePositions for its seating`, async () => {
      const base = await balancedBase(winners);
      const missing = winners - runnerups;
      const scenarios = buildDrawScenarios(base, missing);
      const half = base.rounds / 2;
      const topSlots = base.winners.filter((p) => p <= half);
      const bottomSlots = base.winners.filter((p) => p > half);
      for (const scenario of scenarios) {
        const seats = [
          ...topSlots.slice(0, scenario.upperCount),
          ...bottomSlots.slice(0, missing - scenario.upperCount),
        ];
        const active = deriveActivePositions(seatedState(base, seats));
        expect(asSet(active.runnerups)).toEqual(asSet(scenario.runnerups));
        expect(asSet(active.byes)).toEqual(asSet(scenario.byes));
      }
    });

    it(`(${winners},${runnerups}): scenarios and Do Draw end-states are the same set, no gaps either way`, async () => {
      const base = await balancedBase(winners);
      const missing = winners - runnerups;
      const scenarios = buildDrawScenarios(base, missing);
      const half = base.rounds / 2;
      const topSlots = base.winners.filter((p) => p <= half).length;
      const bottomSlots = base.winners.length - topSlots;
      const hLo = Math.max(0, missing - bottomSlots);
      const hHi = Math.min(missing, topSlots);
      const doDrawStates = new Set<string>();
      for (let h = hLo; h <= hHi; h++) {
        const seats = [
          ...base.winners.filter((p) => p <= half).slice(0, h),
          ...base.winners.filter((p) => p > half).slice(0, missing - h),
        ];
        const active = deriveActivePositions(seatedState(base, seats));
        doDrawStates.add(`${[...active.runnerups].sort((a, b) => a - b).join(",")}|${[...active.byes].sort((a, b) => a - b).join(",")}`);
      }
      const scenarioStates = new Set(
        scenarios.map(
          (s) => `${[...s.runnerups].sort((a, b) => a - b).join(",")}|${[...s.byes].sort((a, b) => a - b).join(",")}`
        )
      );
      expect(scenarioStates).toEqual(doDrawStates);
    });
  }

  it("(16,12): every one of the 1820 fully-seated seatings matches its scenario exactly", async () => {
    const base = await balancedBase(16);
    const missing = 4;
    const scenarios = buildDrawScenarios(base, missing);
    const byH = new Map(scenarios.map((s) => [s.upperCount, s]));
    const half = base.rounds / 2;
    const topSlots = base.winners.filter((p) => p <= half);
    const bottomSlots = base.winners.filter((p) => p > half);
    let checked = 0;
    for (let h = 0; h <= missing; h++) {
      const scenario = byH.get(h)!;
      for (const topSeats of combinations(topSlots, h)) {
        for (const bottomSeats of combinations(bottomSlots, missing - h)) {
          const active = deriveActivePositions(seatedState(base, [...topSeats, ...bottomSeats]));
          expect(asSet(active.runnerups)).toEqual(asSet(scenario.runnerups));
          expect(asSet(active.byes)).toEqual(asSet(scenario.byes));
          checked += 1;
        }
      }
    }
    expect(checked).toBe(1820); // C(16,4) — every fully-seated seating
  });

  it("the default scenario is a legal Do Draw state for every sampled pair", async () => {
    for (const [winners, runnerups] of PAIRS) {
      const base = await balancedBase(winners);
      const missing = winners - runnerups;
      const scenarios = buildDrawScenarios(base, missing);
      const chosen = scenarios[defaultScenarioIndex(scenarios, missing)];
      const half = base.rounds / 2;
      const seats = [
        ...base.winners.filter((p) => p <= half).slice(0, chosen.upperCount),
        ...base.winners.filter((p) => p > half).slice(0, missing - chosen.upperCount),
      ];
      const active = deriveActivePositions(seatedState(base, seats));
      expect(asSet(active.byes)).toEqual(asSet(chosen.byes));
    }
  });
});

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
  [8, 7],
  [8, 6],
  [8, 2],
  [5, 4],
  [5, 3],
  [16, 12],
] as const;

async function balancedBase(winners: number) {
  const data = await calculateDraws({ winners, runnerups: winners });
  return { winners: data.winners, runnerups: data.runnerups, byes: data.byes, round: data.rounds };
}

// A fully-seated Do Draw state: k runner-up-less groups seated so that h of
// them occupy upper-half winner slots (any seats within a half give the same
// end state — releases commute per half). Ticked groups fill the rest.
function seatedState(base: Awaited<ReturnType<typeof balancedBase>>, missing: number, h: number): DrawPrepState {
  const half = base.round / 2;
  const topSlots = base.winners.filter((p) => p <= half);
  const bottomSlots = base.winners.filter((p) => p > half);
  const unticked = new Set([...topSlots.slice(0, h), ...bottomSlots.slice(0, missing - h)]);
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
    round: base.round,
    baseWinnerPositions: base.winners,
    baseRunnerUpPositions: base.runnerups,
    baseByePositions: base.byes,
  };
}

const asSet = (xs: number[]) => new Set(xs);

describe("Draw Positions scenarios match the Do Draw cascade", () => {
  for (const [winners, runnerups] of PAIRS) {
    it(`(${winners},${runnerups}): every scenario equals deriveActivePositions for its seating`, async () => {
      const base = await balancedBase(winners);
      const missing = winners - runnerups;
      const scenarios = buildDrawScenarios(base, missing);
      for (const scenario of scenarios) {
        const active = deriveActivePositions(seatedState(base, missing, scenario.upperCount));
        expect(asSet(active.runnerups)).toEqual(asSet(scenario.runnerups));
        expect(asSet(active.byes)).toEqual(asSet(scenario.byes));
      }
    });

    it(`(${winners},${runnerups}): scenarios and Do Draw end-states are the same set, no gaps either way`, async () => {
      const base = await balancedBase(winners);
      const missing = winners - runnerups;
      const scenarios = buildDrawScenarios(base, missing);
      const half = base.round / 2;
      const topSlots = base.winners.filter((p) => p <= half).length;
      const bottomSlots = base.winners.length - topSlots;
      const hLo = Math.max(0, missing - bottomSlots);
      const hHi = Math.min(missing, topSlots);
      const doDrawStates = new Set<string>();
      for (let h = hLo; h <= hHi; h++) {
        const active = deriveActivePositions(seatedState(base, missing, h));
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

  it("the default scenario is a legal Do Draw state for every sampled pair", async () => {
    for (const [winners, runnerups] of PAIRS) {
      const base = await balancedBase(winners);
      const missing = winners - runnerups;
      const scenarios = buildDrawScenarios(base, missing);
      const chosen = scenarios[defaultScenarioIndex(scenarios, missing)];
      const active = deriveActivePositions(seatedState(base, missing, chosen.upperCount));
      expect(asSet(active.byes)).toEqual(asSet(chosen.byes));
    }
  });
});

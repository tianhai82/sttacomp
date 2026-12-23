import { releaseOppositeHalfSlots } from "../../../web/dist-guard/drawScenarios.mjs";
import { deriveActivePositions } from "../../../web/dist-guard/positions.mjs";

const ROUND = 16;
const BASE_WINNERS = [1, 16, 9, 8, 12, 5];
const CANONICAL_TOP_RUNNERUPS = [4, 6, 3];
const BOTTOM_WINNERS = [16, 9, 12];

const NAME_TO_POS = new Map([
  ["s1_partner", 6],
  ["s2_other_hi", 3],
  ["s3_other_lo", 4],
]);
const POS_TO_NAME = new Map([
  [6, "s1_partner"],
  [3, "s2_other_hi"],
  [4, "s3_other_lo"],
]);

export function start() {
  return { pool: [], releasedCount: 0 };
}

export const events = {
  seed(state, { pool }) {
    state.pool = [...pool];
    state.releasedCount = 0;
  },

  release_next(state) {
    const selectedPositions = new Set(state.pool.map((name) => NAME_TO_POS.get(name)));
    const topRunnerups = CANONICAL_TOP_RUNNERUPS.filter((pos) => selectedPositions.has(pos));

    state.releasedCount += 1;
    const k = state.releasedCount;

    // Draw Positions tab: shared releaseOppositeHalfSlots primitive
    const dp = releaseOppositeHalfSlots(topRunnerups, ROUND, k, 0, BASE_WINNERS);
    const dpPos = dp.releasedTop[k - 1] ?? null;
    const drawPositionsSlot = dpPos === null ? null : (POS_TO_NAME.get(dpPos) ?? null);

    // Do Draw tab: deriveActivePositions with k unticked winners seated in the bottom half
    const groups = BOTTOM_WINNERS.map((pos, i) => ({
      winner: { na: "", name: "", position: pos },
      hasRunnerUp: i >= k,
      runnerUp: null,
    }));
    const active = deriveActivePositions({
      id: "spex-draw-release",
      createdAt: 0,
      numGroups: groups.length,
      eventName: "",
      round: ROUND,
      baseWinnerPositions: [...BASE_WINNERS],
      baseRunnerUpPositions: topRunnerups,
      baseByePositions: [],
      groups,
    });
    const ddPos = active.byes[k - 1] ?? null;
    const doDrawSlot = ddPos === null ? null : (POS_TO_NAME.get(ddPos) ?? null);

    return { drawPositionsSlot, doDrawSlot };
  },
};

import {
  deriveActivePositions,
  getOccupiedPositions,
  getAvailablePositions,
  isInOppositeHalf,
  clearInvalidRunnerUps,
} from "../../../web/dist-guard/positions.mjs";

const ROUND = 8;
const WINNER_SLOTS = {
  top: [1, 4],
  bottom: [8, 5],
};
const RUNNER_UP_SLOTS = {
  top: [3, 2],
  bottom: [6, 7],
};

function halfOf(pos) {
  if (pos === null || pos === undefined) return null;
  return pos <= ROUND / 2 ? "top" : "bottom";
}

function groupIndexOf(group) {
  return group === "g1" ? 0 : 1;
}

export function start() {
  return {
    id: "spex-draw-placement",
    createdAt: 0,
    numGroups: 2,
    eventName: "",
    round: ROUND,
    baseWinnerPositions: [1, 8, 5, 4],
    baseRunnerUpPositions: [3, 6, 7, 2],
    baseByePositions: [],
    groups: [
      { winner: { na: "", name: "", position: null }, hasRunnerUp: true, runnerUp: { na: "", name: "", position: null } },
      { winner: { na: "", name: "", position: null }, hasRunnerUp: true, runnerUp: { na: "", name: "", position: null } },
    ],
  };
}

export const events = {
  place_winner(state, { group, half }) {
    const idx = groupIndexOf(group);
    const current = state.groups[idx];
    const occupied = getOccupiedPositions(state.groups);
    const targetSlot =
      halfOf(current.winner.position) === half
        ? current.winner.position
        : WINNER_SLOTS[half].find((slot) => !occupied.has(slot));
    if (targetSlot === undefined) {
      throw new Error(`No open winner slot in ${half} half for ${group}`);
    }

    const updatedGroups = state.groups.map((g, i) =>
      i === idx ? { ...g, winner: { ...g.winner, position: targetSlot } } : g
    );
    const active = deriveActivePositions({ ...state, groups: updatedGroups });
    const { groups: finalGroups, cleared } = clearInvalidRunnerUps(updatedGroups, active, state.round);
    state.groups = finalGroups;

    return {
      winnerHalf: halfOf(finalGroups[idx].winner.position),
      runnerUpHalf: halfOf(finalGroups[idx].runnerUp?.position ?? null),
      runnerUpCleared: cleared.includes(idx),
    };
  },

  place_runner_up(state, { group, half }) {
    const idx = groupIndexOf(group);
    const current = state.groups[idx];
    if (current.winner.position === null) {
      return {
        accepted: false,
        runnerUpHalf: halfOf(current.runnerUp?.position ?? null),
      };
    }

    const occupied = getOccupiedPositions(state.groups);
    const active = deriveActivePositions(state);
    const own = current.runnerUp?.position ?? null;
    const pool = getAvailablePositions(active.runnerups, occupied);
    // Mirror GroupCard.svelte's selectOptions: a group's own committed slot stays selectable
    const selectable = own !== null && !pool.includes(own) ? [own, ...pool] : pool;
    const available = selectable.filter((pos) =>
      isInOppositeHalf(pos, current.winner.position, state.round)
    );
    const candidate = RUNNER_UP_SLOTS[half].find((slot) => available.includes(slot));
    if (candidate === undefined) {
      return {
        accepted: false,
        runnerUpHalf: halfOf(current.runnerUp?.position ?? null),
      };
    }

    state.groups = state.groups.map((g, i) =>
      i === idx ? { ...g, runnerUp: { ...g.runnerUp, position: candidate } } : g
    );
    return {
      accepted: true,
      runnerUpHalf: halfOf(candidate),
    };
  },
};

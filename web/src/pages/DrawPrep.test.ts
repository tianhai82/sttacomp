import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup, screen } from "@testing-library/svelte";
import DrawPrep from "./DrawPrep.svelte";
import { save as storageSave, load as storageLoad } from "../lib/storage";
import { resolveImport } from "../lib/importDraw";
import { calculateDraws } from "../lib/calculateDraw";
import type { DrawPrepState, Group } from "../lib/types";

afterEach(cleanup);

async function computeDrawData(numGroups: number) {
  // Mirrors the page's own recompute from the real draw calculator
  const data = await calculateDraws({ winners: numGroups, runnerups: numGroups });
  return {
    round: data.rounds,
    baseWinnerPositions: [...data.winners].sort((a, b) => a - b),
    baseRunnerUpPositions: [...data.runnerups],
    baseByePositions: [...data.byes].sort((a, b) => a - b),
  };
}

function buildState(numGroups: number, groups: Group[], drawData: any, eventName: string): DrawPrepState {
  return {
    id: "imported-draw-id",
    createdAt: Date.now(),
    numGroups,
    groups,
    eventName,
    ...drawData,
  };
}

describe("DrawPrep export/import of a kept hidden runner-up", () => {
  it("export carries the unticked group's runner-up NA and name, and import restores them", async () => {
    localStorage.clear();
    const state: DrawPrepState = {
      id: "export-draw-id",
      createdAt: Date.now(),
      numGroups: 2,
      eventName: "Round Trip",
      round: 4,
      baseWinnerPositions: [1, 4],
      baseRunnerUpPositions: [2, 3],
      baseByePositions: [],
      groups: [
        {
          winner: { na: "TAN", name: "Tan A", position: 1 },
          hasRunnerUp: false,
          runnerUp: { na: "MAS", name: "Ali", position: null },
        },
        {
          winner: { na: "KOR", name: "Kim", position: 4 },
          hasRunnerUp: true,
          runnerUp: { na: "JPN", name: "Sato", position: 2 },
        },
      ],
    };
    storageSave(state);
    const { container, unmount } = render(DrawPrep, {
      props: { params: { id: state.id } },
    });
    await screen.findByText("Group 1");

    let captured: Blob | null = null;
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = ((blob: Blob) => {
      captured = blob;
      return "blob:test";
    }) as typeof URL.createObjectURL;
    URL.revokeObjectURL = (() => {}) as typeof URL.revokeObjectURL;
    try {
      await fireEvent.click(screen.getByText("Export"));
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
    expect(captured).not.toBeNull();
    const json = await (captured as Blob).text();
    const exported = JSON.parse(json);
    expect(exported.groups[0]).toEqual({
      winner: { na: "TAN", name: "Tan A", position: 1 },
      hasRunnerUp: false,
      runnerUp: { na: "MAS", name: "Ali", position: null },
    });

    unmount();
    // Drop the exported draw so the import does not collide with it by name
    localStorage.clear();

    const file = new File([json], "round-trip.json", { type: "application/json" });
    const result = await resolveImport(file, computeDrawData, buildState);
    expect(result).not.toBeNull();
    expect(result!.state.groups[0]).toEqual({
      winner: { na: "TAN", name: "Tan A", position: 1 },
      hasRunnerUp: false,
      runnerUp: { na: "MAS", name: "Ali", position: null },
    });

    // The imported draw shows no runner-up row for that group
    const { container: reloaded, unmount: unmountReloaded } = render(DrawPrep, {
      props: { params: { id: result!.state.id } },
    });
    await screen.findByText("Group 1");
    const headings = Array.from(reloaded.querySelectorAll("h3"));
    const g1 = headings
      .find((h) => h.textContent!.trim() === "Group 1")!
      .closest(".rounded-lg") as HTMLElement;
    expect(g1.textContent).not.toContain("Runner-up");
    unmountReloaded();
  });
});

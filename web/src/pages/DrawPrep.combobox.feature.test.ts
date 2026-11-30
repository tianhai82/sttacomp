import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, cleanup, screen } from "@testing-library/svelte";
import DrawPrep from "./DrawPrep.svelte";
import { save as storageSave, load as storageLoad } from "../lib/storage";
import type { DrawPrepState, Group } from "../lib/types";

afterEach(cleanup);

const DRAW_ID = "combobox-feature-draw-id";

function player(na: string, name: string, position: number | null) {
  return { na, name, position };
}

function fullyDrawnGroups(): Group[] {
  return [
    { winner: player("TAN", "Tan A", 1), hasRunnerUp: true, runnerUp: player("MAS", "Ali", 13) },
    { winner: player("KOR", "Kim", 8), hasRunnerUp: true, runnerUp: player("JPN", "Sato", 14) },
    { winner: player("SIN", "Lim", 9), hasRunnerUp: true, runnerUp: player("THA", "Som", 5) },
    { winner: player("IND", "Kum", 12), hasRunnerUp: true, runnerUp: player("VIE", "Nguy", 4) },
    { winner: player("PHI", "Rey", 16), hasRunnerUp: true, runnerUp: player("IDN", "Put", 6) },
  ];
}

function undrawnGroups(): Group[] {
  return fullyDrawnGroups().map((g) => ({
    winner: player(g.winner.na, g.winner.name, null),
    hasRunnerUp: true,
    runnerUp: player(g.runnerUp!.na, g.runnerUp!.name, null),
  }));
}

function buildState(groups: Group[]): DrawPrepState {
  return {
    id: DRAW_ID,
    createdAt: Date.now(),
    numGroups: groups.length,
    groups,
    eventName: "Combobox Feature Event",
    round: 16,
    baseWinnerPositions: [1, 8, 9, 12, 16],
    baseRunnerUpPositions: [4, 5, 6, 13, 14],
    baseByePositions: [2, 3, 7, 10, 11, 15],
  };
}

async function renderDraw(state: DrawPrepState) {
  storageSave(state);
  const { container } = render(DrawPrep, { props: { params: { id: state.id } } });
  await screen.findByText("Group 1");
  return container;
}

function groupCard(container: HTMLElement, n: number): HTMLElement {
  const heading = Array.from(container.querySelectorAll("h3")).find(
    (h) => h.textContent!.trim() === `Group ${n}`
  );
  const card = heading?.closest(".rounded-lg");
  if (!card) throw new Error(`Group ${n} card not found`);
  return card as HTMLElement;
}

function comboboxInputs(card: HTMLElement): HTMLInputElement[] {
  return Array.from(card.querySelectorAll("input[role='combobox']")) as HTMLInputElement[];
}

// The chart renders a desktop and a mobile markup, so each position label appears twice.
function chartLabels(container: HTMLElement, pos: number): string[] {
  return Array.from(container.querySelectorAll("span"))
    .filter((s) => s.textContent!.trim() === String(pos) && s.nextElementSibling)
    .map((s) => s.nextElementSibling!.textContent!.trim());
}

function storedGroups(): Group[] | undefined {
  return storageLoad(DRAW_ID)?.groups;
}

describe("DrawPrep feature acceptance: position combobox", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("the runner-up picker lists exactly DrawPrep's opposite-half pool for its group", async () => {
    const container = await renderDraw(buildState(undrawnGroups()));
    const card = groupCard(container, 1);

    // place Group 1's winner at position 1
    const winnerBox = comboboxInputs(card)[0];
    await fireEvent.focus(winnerBox);
    await fireEvent.input(winnerBox, { target: { value: "1" } });
    await fireEvent.keyDown(winnerBox, { key: "Enter" });

    // Group 1's runner-up pool = base runner-ups in the opposite half of 1 (round 16)
    const ruBox = comboboxInputs(card)[1];
    const list = document.getElementById(ruBox.getAttribute("aria-controls")!);
    const choices = Array.from(list!.querySelectorAll('[role="option"]')).map((o) =>
      o.textContent!.trim()
    );
    expect(choices).toEqual(["13", "14"]);
  });

  it("places a winner and a runner-up by typing a prefix + Enter, then clears the runner-up with ×", async () => {
    const container = await renderDraw(buildState(undrawnGroups()));
    const card = groupCard(container, 1);

    // Winner of Group 1: pool [1, 8, 9, 12, 16]; "1" matches 1, 12, 16; Enter commits
    // the highlighted first match (1).
    const winnerBox = comboboxInputs(card)[0];
    await fireEvent.focus(winnerBox);
    await fireEvent.input(winnerBox, { target: { value: "1" } });
    await fireEvent.keyDown(winnerBox, { key: "Enter" });

    expect(chartLabels(container, 1)).toEqual(["Tan A (TAN)", "Tan A (TAN)"]);
    // storage persists on unmount; asserted after cleanup below

    // Runner-up of Group 1: opposite half of position 1 in round 16 → pool [13, 14];
    // "1" matches both; Enter commits the highlighted first match (13).
    const runnerUpBox = comboboxInputs(card)[1];
    await fireEvent.focus(runnerUpBox);
    await fireEvent.input(runnerUpBox, { target: { value: "1" } });
    await fireEvent.keyDown(runnerUpBox, { key: "Enter" });

    expect(chartLabels(container, 13)).toEqual(["Ali (MAS)", "Ali (MAS)"]);
    expect(container.textContent).not.toContain("position cleared");

    // Clear the runner-up placement with × — same outcome as today's empty option.
    const clearButton = screen.getByRole("button", { name: "Clear Group 1 runner-up position" });
    await fireEvent.mouseDown(clearButton);

    expect(chartLabels(container, 13)).not.toContain("Ali (MAS)");
    expect(container.textContent).not.toContain("position cleared");

    cleanup();
    const g1 = storedGroups()![0];
    expect(g1.winner.position).toBe(1);
    expect(g1.runnerUp!.position).toBe(null);
    expect(g1.runnerUp!.na).toBe("MAS");
    expect(g1.runnerUp!.name).toBe("Ali");
  });
});

import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, cleanup, screen } from "@testing-library/svelte";
import DrawPrep from "./DrawPrep.svelte";
import { save as storageSave, load as storageLoad } from "../lib/storage";
import type { DrawPrepState, Group } from "../lib/types";

afterEach(cleanup);

const DRAW_ID = "feature-draw-id";

function player(na: string, name: string, position: number | null) {
  return { na, name, position };
}

// The fully drawn 5-group reference state from the design doc:
// winner slots 1, 8, 9, 12, 16; runner-up slots 4, 5, 6, 13, 14; byes 2, 3, 7, 10, 11, 15.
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
    eventName: "Feature Event",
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

function toggleBox(card: HTMLElement): HTMLInputElement {
  const box = card.querySelector("input[type='checkbox']");
  if (!box) throw new Error("toggle checkbox not found");
  return box as HTMLInputElement;
}

// A real browser flips the box before the change event fires; happy-dom does not.
async function untick(box: HTMLInputElement) {
  box.checked = false;
  await fireEvent.change(box);
}

async function tick(box: HTMLInputElement) {
  box.checked = true;
  await fireEvent.change(box);
}

// Reader shim: the position picker is a combobox; expose the select-shaped
// view (value from the input's display text, options from its listbox, which
// stays in the DOM even while closed) so the assertions below are untouched.
function runnerUpSelect(card: HTMLElement): { value: string; options: { value: string }[] } {
  const inputs = Array.from(card.querySelectorAll("input[role='combobox']"));
  const input = inputs[inputs.length - 1] as HTMLInputElement;
  if (!input) throw new Error("runner-up combobox not found");
  const list = document.getElementById(input.getAttribute("aria-controls")!);
  const options = Array.from(list!.querySelectorAll('[role="option"]')).map((o) => ({
    value: o.textContent!.trim(),
  }));
  return { value: input.value, options };
}

// The chart renders a desktop and a mobile markup, so each position label appears twice.
function chartLabels(container: HTMLElement, pos: number): string[] {
  return Array.from(container.querySelectorAll("span"))
    .filter((s) => s.textContent!.trim() === String(pos) && s.nextElementSibling)
    .map((s) => s.nextElementSibling!.textContent!.trim());
}

function textInputs(card: HTMLElement): HTMLInputElement[] {
  return Array.from(card.querySelectorAll("input[type='text']"));
}

function storedGroups(): Group[] | undefined {
  return storageLoad(DRAW_ID)?.groups;
}

describe("DrawPrep feature acceptance: guarded Has runner-up toggle", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("confirm", vi.fn(() => false));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("cancelling the dialog on Group 1 leaves everything unchanged, box ticked", async () => {
    const container = await renderDraw(buildState(fullyDrawnGroups()));
    const card = groupCard(container, 1);
    const box = toggleBox(card);
    expect(box.checked).toBe(true);
    const textBefore = container.textContent;
    const storedBefore = JSON.stringify(storedGroups());

    await untick(box);

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(box.checked).toBe(true);
    expect(container.textContent).toBe(textBefore);
    expect(container.textContent).not.toContain("position cleared");
    cleanup();
    expect(JSON.stringify(storedGroups())).toBe(storedBefore);
  });

  it("confirming Group 1's untick keeps its runner-up NA and name, byes 14, clears Group 2's position", async () => {
    vi.mocked(confirm).mockReturnValue(true);
    const container = await renderDraw(buildState(fullyDrawnGroups()));

    await untick(toggleBox(groupCard(container, 1)));

    expect(confirm).toHaveBeenCalledTimes(1);
    // Group 1 shows no runner-up row
    expect(groupCard(container, 1).textContent).not.toContain("Runner-up");
    // 14 became a bye in both chart markups
    expect(chartLabels(container, 14)).toEqual(["BYE", "BYE"]);
    // the cascade warning is shown
    expect(container.textContent).toContain(
      "Group 2 runner-up position cleared (no longer valid)"
    );
    // Group 2's runner-up: position unselected, 13 the only choice, name kept
    const g2 = groupCard(container, 2);
    const g2Select = runnerUpSelect(g2);
    expect(g2Select.value).toBe("");
    const choices = Array.from(g2Select.options)
      .map((o) => o.value)
      .filter((v) => v !== "");
    expect(choices).toEqual(["13"]);
    const g2Inputs = textInputs(g2);
    expect(g2Inputs[2].value).toBe("JPN");
    expect(g2Inputs[3].value).toBe("Sato");

    cleanup();
    const g1 = storedGroups()![0];
    expect(g1.hasRunnerUp).toBe(false);
    expect(g1.runnerUp).toEqual({ na: "MAS", name: "Ali", position: null });
  });

  it("ticking Group 1 again restores the row with NA and name, no dialog, 14 unplaced again", async () => {
    vi.mocked(confirm).mockReturnValue(true);
    const container = await renderDraw(buildState(fullyDrawnGroups()));
    const box = toggleBox(groupCard(container, 1));
    await untick(box);

    await tick(box);

    expect(confirm).toHaveBeenCalledTimes(1); // ticking never asks
    const card = groupCard(container, 1);
    expect(card.textContent).toContain("Runner-up");
    const inputs = textInputs(card);
    expect(inputs[2].value).toBe("MAS");
    expect(inputs[3].value).toBe("Ali");
    expect(runnerUpSelect(card).value).toBe("");
    expect(chartLabels(container, 14)).toEqual(["Runner-up", "Runner-up"]);
  });

  it("unticking a group with an emptied runner-up row hides it immediately, no dialog", async () => {
    const groups = undrawnGroups();
    groups[2] = {
      winner: player("SIN", "Lim", null),
      hasRunnerUp: true,
      runnerUp: player("", "", null),
    };
    const container = await renderDraw(buildState(groups));

    await untick(toggleBox(groupCard(container, 3)));

    expect(confirm).not.toHaveBeenCalled();
    expect(groupCard(container, 3).textContent).not.toContain("Runner-up");
  });

  it("cancelling Group 4's untick keeps its runner-up row with NA and name", async () => {
    const container = await renderDraw(buildState(undrawnGroups()));
    const storedBefore = JSON.stringify(storedGroups());

    await untick(toggleBox(groupCard(container, 4)));

    expect(confirm).toHaveBeenCalledTimes(1);
    const card = groupCard(container, 4);
    expect(card.textContent).toContain("Runner-up");
    const inputs = textInputs(card);
    expect(inputs[2].value).toBe("VIE");
    expect(inputs[3].value).toBe("Nguy");
    cleanup();
    expect(JSON.stringify(storedGroups())).toBe(storedBefore);
  });
});

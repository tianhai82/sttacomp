import "@testing-library/jest-dom/vitest";
import { describe, it, expect, afterEach } from "vitest";
import { render, fireEvent, cleanup, screen } from "@testing-library/svelte";
import Draw from "./Draw.svelte";
import { calculateDraws } from "../lib/calculateDraw";
import { deriveActivePositions } from "../lib/positions";
import type { DrawPrepState } from "../lib/types";

afterEach(cleanup);

// Reader shims over the static sheet layout --------------------------------

async function calculateSheet(winners: string, runnerups: string) {
  render(Draw, {});
  fireEvent.input(screen.getByLabelText("Total no. of winners"), {
    target: { value: winners },
  });
  fireEvent.input(screen.getByLabelText("Total no. of runner-ups"), {
    target: { value: runnerups },
  });
  fireEvent.click(screen.getByRole("button", { name: "Calculate" }));
  await screen.findByText("Byes' Positions");
}

function sectionCard(container: HTMLElement, heading: string): HTMLElement {
  const h2 = Array.from(container.querySelectorAll("h2")).find(
    (h) => h.textContent!.trim() === heading
  );
  const card = h2?.closest(".rounded-lg");
  if (!card) throw new Error(`section "${heading}" not found`);
  return card as HTMLElement;
}

function positionsIn(card: HTMLElement): number[] {
  return Array.from(card.querySelectorAll(".w-12")).map((el) =>
    Number(el.textContent!.trim())
  );
}

function scenarioNoteLines(): string[] {
  return screen
    .queryAllByText(/without runner-up/)
    .filter((el) => el.textContent!.includes("discard"))
    .map((el) => el.textContent!.trim());
}

// Cross-tab helper: a real Do Draw state (8 groups, one unticked, seated)
function doDrawActiveRunnerUps(untickedWinnerPosition: number): number[] {
  const base = {
    id: "e2e-do-draw",
    createdAt: Date.now(),
    numGroups: 8,
    eventName: "",
    round: 16,
    baseWinnerPositions: [1, 16, 9, 8, 12, 5, 13, 4],
    baseRunnerUpPositions: [11, 6, 14, 3, 10, 7, 15, 2],
    baseByePositions: [] as number[],
  };
  const groups = base.baseWinnerPositions.map((pos, i) => ({
    winner: { na: "", name: `W${i + 1}`, position: i === 0 ? untickedWinnerPosition : pos },
    hasRunnerUp: i !== 0,
    runnerUp: i === 0 ? null : { na: "", name: `R${i + 1}`, position: null },
  }));
  const state: DrawPrepState = { ...base, groups };
  return deriveActivePositions(state).runnerups;
}

// Feature acceptance -------------------------------------------------------

describe("Draw Positions scenario sheets (feature)", () => {
  it("8 winners / 7 runner-ups: default sheet (bye 2) with a swap note, matching Do Draw's dropdown", async () => {
    await calculateSheet("8", "7");

    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
    expect(byes).toEqual([2]);
    const rus = positionsIn(sectionCard(document.body, "Runner-Ups' Positions"));
    expect(rus).not.toContain(2);
    expect(rus).toHaveLength(7);

    // The bracket preview marks the default scenario's bye
    const byePositions = Array.from(document.body.querySelectorAll("span"))
      .filter((s) => s.nextElementSibling?.textContent === "BYE")
      .map((s) => Number(s.textContent));
    expect(byePositions).toEqual([2]);

    // Differences note: card-workflow wording — discard RU card 15, bye card 2 joins the draw
    expect(scenarioNoteLines()).toEqual([
      "Winner without runner-up drawn to the upper half: discard runner-up card 15 — bye card 2 goes into the runner-up draw",
    ]);
    expect(screen.queryByText(/different halves/)).toBeNull(); // odd missing count: no advice

    // Cross-tab: Do Draw with the runner-up-less group seated bottom (slot 16)
    // derives the same active runner-up numbers the default scenario shows.
    const doDrawRus = doDrawActiveRunnerUps(16);
    expect([...doDrawRus].sort((a, b) => a - b)).toEqual(rus);
  });

  it("8 winners / 6 runner-ups (even missing): advice to split across halves plus swap lines", async () => {
    await calculateSheet("8", "6");

    expect(positionsIn(sectionCard(document.body, "Byes' Positions"))).toEqual([2, 15]);
    expect(screen.getByText(/Draw the 2 winners without a runner-up to different halves/)).toBeInTheDocument();
    expect(screen.getByText(/2 in the upper and 1 in the lower|1 in the upper and 1 in the lower/)).toBeInTheDocument();
    expect(scenarioNoteLines()).toEqual([
      "0 of 2 winners without runner-up in the upper half: discard runner-up card 7 — bye card 15 goes into the runner-up draw",
      "2 of 2 winners without runner-up in the upper half: discard runner-up card 10 — bye card 2 goes into the runner-up draw",
    ]);
  });

  it("8 winners / 3 runner-ups (odd missing): swap lines only, no even-split advice", async () => {
    await calculateSheet("8", "3");

    expect(positionsIn(sectionCard(document.body, "Byes' Positions"))).toEqual([2, 3, 7, 10, 15]);
    expect(screen.queryByText(/different halves/)).toBeNull();
    const lines = scenarioNoteLines();
    expect(lines).toHaveLength(3);
    expect(lines[2]).toBe(
      "4 of 5 winners without runner-up in the upper half: discard runner-up cards 11 and 14 — bye cards 3 and 7 go into the runner-up draw"
    );
  });

  it("unbounded or fractional counts on the scenario path show the input error, not a sheet", async () => {
    async function expectInputError(winners: string, runnerups: string) {
      render(Draw, {});
      fireEvent.input(screen.getByLabelText("Total no. of winners"), { target: { value: winners } });
      fireEvent.input(screen.getByLabelText("Total no. of runner-ups"), { target: { value: runnerups } });
      fireEvent.click(screen.getByRole("button", { name: "Calculate" }));
      await screen.findByText(/whole numbers/i);
      expect(scenarioNoteLines()).toHaveLength(0);
      cleanup();
    }
    await expectInputError("100000", "50000");
    await expectInputError("3.5", "1");
  });

  it("8 winners / 4 runner-ups (even missing): advice line and swap lines, sheet stays on the default", async () => {
    await calculateSheet("8", "4");

    expect(screen.getByText(/Draw the 4 winners without a runner-up to different halves/)).toBeInTheDocument();
    expect(screen.getByText(/2 in the upper and 2 in the lower half/)).toBeInTheDocument();
    const lines = scenarioNoteLines();
    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe(
      "0 of 4 winners without runner-up in the upper half: discard runner-up cards 3 and 6 — bye cards 10 and 15 go into the runner-up draw"
    );
    expect(lines[1]).toBe("1 of 4 winners without runner-up in the upper half: discard runner-up card 3 — bye card 10 goes into the runner-up draw");
    expect(lines[3]).toBe("4 of 4 winners without runner-up in the upper half: discard runner-up cards 11 and 14 — bye cards 2 and 7 go into the runner-up draw");
    // the sheet itself keeps the default (h=2) lists
    expect(positionsIn(sectionCard(document.body, "Byes' Positions"))).toEqual([2, 7, 10, 15]);
  });

  it("runner-ups equal to winners, or zero: legacy sheet with no note", async () => {
    await calculateSheet("8", "8");
    expect(scenarioNoteLines()).toHaveLength(0);
    expect(screen.queryByText(/discard/)).toBeNull();
    expect(positionsIn(sectionCard(document.body, "Byes' Positions"))).toEqual([]);
    expect(positionsIn(sectionCard(document.body, "Runner-Ups' Positions"))).toEqual([2, 3, 6, 7, 10, 11, 14, 15]);
    cleanup();

    await calculateSheet("8", "0");
    expect(screen.queryByText("Runner-Ups' Positions")).toBeNull();
    expect(positionsIn(sectionCard(document.body, "Byes' Positions"))).toEqual([]);
  });

  it("every scenario's lists partition the round together with the winners", async () => {
    for (const [w, r] of [[8, 7], [8, 6], [8, 2], [5, 4], [5, 3], [16, 12]] as const) {
      const base = await calculateDraws({ winners: w, runnerups: w });
      const { buildDrawScenarios } = await import("../lib/drawScenarios");
      const scenarios = buildDrawScenarios(base, w - r);
      expect(scenarios.length).toBeGreaterThan(0);
      const round = base.rounds;
      for (const s of scenarios) {
        const all = [...s.winners, ...s.runnerups, ...s.byes];
        expect(new Set(all).size).toBe(round);
        expect(s.byes).toHaveLength(round - w - r);
      }
    }
  });
});

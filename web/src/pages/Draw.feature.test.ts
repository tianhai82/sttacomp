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

function scenarioButtons(): HTMLButtonElement[] {
  return screen
    .getAllByRole("button")
    .filter((b) => /without runner-up/i.test(b.textContent ?? "")) as HTMLButtonElement[];
}

function pressedScenario(): string {
  const pressed = scenarioButtons().filter((b) => b.getAttribute("aria-pressed") === "true");
  if (pressed.length !== 1) throw new Error(`expected exactly one pressed scenario, got ${pressed.length}`);
  return pressed[0].textContent!.trim();
}

async function selectScenario(labelPart: RegExp) {
  const target = scenarioButtons().find((b) => labelPart.test(b.textContent ?? ""));
  if (!target) throw new Error(`no scenario button matches ${labelPart}`);
  await fireEvent.click(target);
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
  it("8 winners / 7 runner-ups: two scenarios, lower-half default with bye 2, matching Do Draw's dropdown", async () => {
    await calculateSheet("8", "7");

    const buttons = scenarioButtons();
    expect(buttons).toHaveLength(2);
    expect(pressedScenario()).toMatch(/lower half/i);

    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
    expect(byes).toEqual([2]);
    const rus = positionsIn(sectionCard(document.body, "Runner-Ups' Positions"));
    expect(rus).not.toContain(2);
    expect(rus).toHaveLength(7);

    // Cross-tab: Do Draw with the runner-up-less group seated bottom (slot 16)
    // derives the same active runner-up numbers the default scenario shows.
    const doDrawRus = doDrawActiveRunnerUps(16);
    expect([...doDrawRus].sort((a, b) => a - b)).toEqual(rus);
  });

  it("switching to the upper-half scenario moves the bye from 2 to 15 and re-renders the sheet", async () => {
    await calculateSheet("8", "7");
    await selectScenario(/upper half/i);

    expect(pressedScenario()).toMatch(/upper half/i);
    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
    expect(byes).toEqual([15]);
    const rus = positionsIn(sectionCard(document.body, "Runner-Ups' Positions"));
    expect(rus).not.toContain(15);
    expect(rus).toHaveLength(7);

    // The bracket preview re-renders with the selected scenario's slots:
    // SplitDraw strips the "pos: " prefix, so read pos spans paired with BYE labels
    const byePositions = Array.from(document.body.querySelectorAll("span"))
      .filter((s) => s.nextElementSibling?.textContent === "BYE")
      .map((s) => Number(s.textContent));
    expect(byePositions).toContain(15);
    expect(byePositions).not.toContain(2);

    const doDrawRus = doDrawActiveRunnerUps(1); // runner-up-less winner seated top
    expect([...doDrawRus].sort((a, b) => a - b)).toEqual(rus);
  });

  it("8 winners / 3 runner-ups (5 missing, the <=4 button boundary): four scenarios, most even default", async () => {
    await calculateSheet("8", "3");
    expect(scenarioButtons()).toHaveLength(4);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(pressedScenario()).toMatch(/2 of 5/);
    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
    expect(byes).toEqual([2, 3, 7, 10, 15]);
  });

  it("unbounded or fractional counts on the scenario path show the input error, not a sheet", async () => {
    async function expectInputError(winners: string, runnerups: string) {
      render(Draw, {});
      fireEvent.input(screen.getByLabelText("Total no. of winners"), { target: { value: winners } });
      fireEvent.input(screen.getByLabelText("Total no. of runner-ups"), { target: { value: runnerups } });
      fireEvent.click(screen.getByRole("button", { name: "Calculate" }));
      await screen.findByText(/whole numbers/i);
      expect(scenarioButtons()).toHaveLength(0);
      cleanup();
    }
    await expectInputError("100000", "50000");
    await expectInputError("3.5", "1");
  });

  it("8 winners / 6 runner-ups: three scenarios, most even split selected by default", async () => {
    await calculateSheet("8", "6");

    const buttons = scenarioButtons();
    expect(buttons).toHaveLength(3);
    expect(pressedScenario()).toMatch(/1 of 2/);

    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
    expect(byes).toEqual([2, 15]);
  });

  it("runner-ups equal to winners, or zero: legacy sheet with no selector", async () => {
    await calculateSheet("8", "8");
    expect(scenarioButtons()).toHaveLength(0);
    expect(positionsIn(sectionCard(document.body, "Byes' Positions"))).toEqual([]);
    expect(positionsIn(sectionCard(document.body, "Runner-Ups' Positions"))).toEqual([2, 3, 6, 7, 10, 11, 14, 15]);
    cleanup();

    await calculateSheet("8", "0");
    expect(scenarioButtons()).toHaveLength(0);
    expect(screen.queryByText("Runner-Ups' Positions")).toBeNull();
    expect(positionsIn(sectionCard(document.body, "Byes' Positions"))).toEqual([]);
  });

  it("8 winners / 4 runner-ups: five scenarios collapse into the compact dropdown, default preselected", async () => {
    await calculateSheet("8", "4");
    expect(scenarioButtons()).toHaveLength(0); // more than four → dropdown, not buttons

    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select.options).toHaveLength(5);
    expect(Number(select.value)).toBe(2); // default: most even split (h=2)

    select.value = "4";
    await fireEvent.change(select);
    const byes = positionsIn(sectionCard(document.body, "Byes' Positions"));
    expect(byes).toEqual([10, 11, 14, 15]);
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

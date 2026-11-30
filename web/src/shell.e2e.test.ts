import "@testing-library/jest-dom/vitest";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, fireEvent, cleanup, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import Shell from "./pages/Shell.svelte";
import { save as storageSave } from "./lib/storage";
import type { DrawPrepState, Group } from "./lib/types";

// Feature acceptance (docs/plans/2026-11-30-tab-retention/tab-retention-design.md):
// both pages stay mounted behind the keep-alive Shell; the route only toggles
// visibility, so every view survives tab round-trips. The E2E drives the real
// hash like the browser does.
afterEach(cleanup);

// happy-dom dispatches hashchange asynchronously (window.setTimeout); give the
// router state, deriveds and effects two macrotask rounds to settle.
async function flush() {
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
  await tick();
}

async function drive(hash: string) {
  window.location.hash = hash;
  await flush();
}

function pageWrapper(name: string): HTMLElement {
  const el = document.querySelector(`[data-page="${name}"]`);
  if (!el) throw new Error(`page wrapper ${name} not found`);
  return el as HTMLElement;
}
const expectVisible = (name: string) => expect(pageWrapper(name)).not.toHaveClass("hidden");
const expectHidden = (name: string) => expect(pageWrapper(name)).toHaveClass("hidden");

const DRAW_ID = "e2e-tab-draw";

function player(na: string, name: string, position: number | null) {
  return { na, name, position };
}

function seedGroups(): Group[] {
  return [
    { winner: player("TAN", "Tan A", 1), hasRunnerUp: true, runnerUp: player("MAS", "Ali", 13) },
    { winner: player("KOR", "Kim", 8), hasRunnerUp: true, runnerUp: player("JPN", "Sato", 14) },
    { winner: player("SIN", "Lim", 9), hasRunnerUp: true, runnerUp: player("THA", "Som", 5) },
    { winner: player("IND", "Kum", 12), hasRunnerUp: true, runnerUp: player("VIE", "Nguy", 4) },
    { winner: player("PHI", "Rey", 16), hasRunnerUp: true, runnerUp: player("IDN", "Put", 6) },
  ];
}

function seedState(): DrawPrepState {
  return {
    id: DRAW_ID,
    createdAt: Date.now(),
    numGroups: 5,
    groups: seedGroups(),
    eventName: "Feature Event",
    round: 16,
    baseWinnerPositions: [1, 8, 9, 12, 16],
    baseRunnerUpPositions: [4, 5, 6, 13, 14],
    baseByePositions: [2, 3, 7, 10, 11, 15],
  };
}

function sectionCard(heading: string): HTMLElement {
  const h2 = Array.from(document.body.querySelectorAll("h2")).find(
    (h) => h.textContent!.trim() === heading
  );
  const card = h2?.closest(".rounded-lg");
  if (!card) throw new Error(`section "${heading}" not found`);
  return card as HTMLElement;
}

// The Winners' Positions h2 carries the nested Ascending checkbox, so its text
// is more than the heading — match by inclusion.
function winnersCard(): HTMLElement {
  const h2 = Array.from(document.body.querySelectorAll("h2")).find((h) =>
    h.textContent!.includes("Winners' Positions")
  );
  const card = h2?.closest(".rounded-lg");
  if (!card) throw new Error(`section "Winners' Positions" not found`);
  return card as HTMLElement;
}

function positionsIn(card: HTMLElement): number[] {
  return Array.from(card.querySelectorAll(".w-12")).map((el) =>
    Number(el.textContent!.trim())
  );
}

// The Do Draw header tab anchor, found by its href (the two responsive label
// spans make accessible names awkward).
function doDrawTab(href: string): HTMLElement {
  const tab = document.querySelector(`a[href="${href}"]`);
  if (!tab) throw new Error(`Do Draw tab with href ${href} not found`);
  return tab as HTMLElement;
}

beforeEach(async () => {
  localStorage.clear();
  window.location.hash = "#/";
  await flush();
});

describe("Tab retention (feature acceptance)", () => {
  it("FA1: a calculated Positions sheet, its inputs and Ascending survive a tab round-trip without recalculation", async () => {
    render(Shell);
    await drive("#/");
    fireEvent.input(screen.getByLabelText("Total no. of winners"), { target: { value: "24" } });
    fireEvent.input(screen.getByLabelText("Total no. of runner-ups"), { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: "Calculate" }));
    await screen.findByText("Byes' Positions");
    const asc = screen.getByRole("checkbox") as HTMLInputElement;
    asc.checked = true;
    await fireEvent.change(asc);

    await drive("#/draw-prep");
    expectVisible("draw-prep");
    expectHidden("positions");

    await drive("#/");
    expectVisible("positions");
    expectHidden("draw-prep");
    expect((screen.getByLabelText("Total no. of winners") as HTMLInputElement).value).toBe("24");
    expect((screen.getByLabelText("Total no. of runner-ups") as HTMLInputElement).value).toBe("20");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText("Byes' Positions")).toBeInTheDocument();
    expect(positionsIn(winnersCard())).toHaveLength(24);
    expect(document.querySelector(".animate-spin")).toBeNull(); // no re-calculation spinner
  });

  it("FA2: editing draw X survives a tab round-trip — the Do Draw tab returns to editing, never the list", async () => {
    storageSave(seedState());
    render(Shell);
    await drive(`#/draw-prep/draw/${DRAW_ID}`);
    await screen.findByText("Group 1");

    await drive("#/");
    expectVisible("positions");
    // The remembered sub-view drives the tab href...
    const tab = doDrawTab(`#/draw-prep/draw/${DRAW_ID}`);
    fireEvent.click(tab);
    await flush();
    // ...and the editing view reappears intact, with no My Draws interlude.
    expectVisible("draw-prep");
    expectHidden("positions");
    await screen.findByText("Group 1");
    expect(screen.getByDisplayValue("Tan A")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "My Draws" })).toBeNull();
  });

  it("FA3: the Do Draw list view survives a tab round-trip", async () => {
    render(Shell);
    await drive("#/draw-prep");
    expect(screen.getByRole("region", { name: "My Draws" })).toBeInTheDocument();

    await drive("#/");
    await drive("#/draw-prep");
    expectVisible("draw-prep");
    expect(screen.getByRole("region", { name: "My Draws" })).toBeInTheDocument();
    expect(screen.queryByText("Group 1")).toBeNull();
  });

  it("FA4: after an explicit Back to My Draws, tab round-trips land on the list (clear-on-back)", async () => {
    storageSave(seedState());
    render(Shell);
    await drive(`#/draw-prep/draw/${DRAW_ID}`);
    await screen.findByText("Group 1");

    fireEvent.click(screen.getByRole("button", { name: /Back to My Draws/ }));
    await screen.findByRole("region", { name: "My Draws" });

    await drive("#/");
    fireEvent.click(doDrawTab("#/draw-prep"));
    await flush();
    expect(screen.getByRole("region", { name: "My Draws" })).toBeInTheDocument();
    expect(screen.queryByText("Group 1")).toBeNull();
  });

  it("FA5: the mobile KO Chart sub-tab survives a tab round-trip", async () => {
    storageSave(seedState());
    render(Shell);
    await drive(`#/draw-prep/draw/${DRAW_ID}`);
    await screen.findByText("Group 1");

    fireEvent.click(screen.getByRole("button", { name: "KO Chart" }));
    await flush();
    const groupsPanel = Array.from(document.body.querySelectorAll("h2"))
      .find((h) => h.textContent!.includes("Groups (5)"))
      ?.closest('div[class*="md:w-1/2"]');
    if (!groupsPanel) throw new Error("groups panel not found");
    expect(groupsPanel).toHaveClass("hidden"); // Groups hidden on mobile = KO Chart active

    await drive("#/");
    await drive(`#/draw-prep/draw/${DRAW_ID}`);
    await screen.findByText("Group 1");
    expect(groupsPanel).toHaveClass("hidden"); // still KO Chart
  });

  it("FA6: a half-filled setup form survives a tab round-trip", async () => {
    render(Shell);
    await drive("#/draw-prep");
    fireEvent.click(screen.getByRole("button", { name: "+ New Draw" }));
    await flush();
    fireEvent.input(screen.getByLabelText("Event name"), { target: { value: "U13 Boys Singles" } });
    fireEvent.input(screen.getByLabelText("Number of groups"), { target: { value: "12" } });

    await drive("#/");
    await drive("#/draw-prep");
    expectVisible("draw-prep");
    expect(screen.getByText("Draw Preparation Setup")).toBeInTheDocument();
    expect((screen.getByLabelText("Event name") as HTMLInputElement).value).toBe("U13 Boys Singles");
    expect((screen.getByLabelText("Number of groups") as HTMLInputElement).value).toBe("12");
  });

  it("FA7: a deep link to an editing route restores the draw from localStorage", async () => {
    storageSave(seedState());
    window.location.hash = `#/draw-prep/draw/${DRAW_ID}`;
    render(Shell);
    await flush();
    await screen.findByText("Group 1");
    expect(screen.getByDisplayValue("Tan A")).toBeInTheDocument();
  });

  it("FA8: a reload at #/ starts Positions empty", async () => {
    render(Shell);
    await flush();
    expect((screen.getByLabelText("Total no. of winners") as HTMLInputElement).value).toBe("20");
    expect((screen.getByLabelText("Total no. of runner-ups") as HTMLInputElement).value).toBe("20");
    expect(screen.queryByText("Byes' Positions")).toBeNull();
    expectVisible("positions");
  });

  it("FA9: a garbage hash shows the Positions content and leaves the hash alone", async () => {
    render(Shell);
    await drive("#/nonsense");
    expectVisible("positions");
    expectHidden("draw-prep");
    expect(window.location.hash).toBe("#/nonsense");
    expect(screen.getByLabelText("Total no. of winners")).toBeInTheDocument();
  });
});

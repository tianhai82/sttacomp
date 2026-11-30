import "@testing-library/jest-dom/vitest";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/svelte";
import { tick } from "svelte";
import Shell from "./Shell.svelte";
import { save as storageSave } from "../lib/storage";
import type { DrawPrepState, Group } from "../lib/types";

// R1: keep-alive visibility shell — both pages stay mounted; the location only
// toggles which wrapper is visible, and mounting the hidden page leaves the
// visible one untouched.
// R2: the Do Draw tab returns to the sub-view you left (remembered route),
// clear-on-back updates the memory, and a fresh draw opens on Groups.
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

function player(na: string, name: string, position: number | null) {
  return { na, name, position };
}

function seededState(id: string, eventName: string): DrawPrepState {
  const groups: Group[] = [
    { winner: player("TAN", "Tan A", 1), hasRunnerUp: true, runnerUp: player("MAS", "Ali", 13) },
    { winner: player("KOR", "Kim", 8), hasRunnerUp: true, runnerUp: player("JPN", "Sato", 14) },
    { winner: player("SIN", "Lim", 9), hasRunnerUp: true, runnerUp: player("THA", "Som", 5) },
    { winner: player("IND", "Kum", 12), hasRunnerUp: true, runnerUp: player("VIE", "Nguy", 4) },
    { winner: player("PHI", "Rey", 16), hasRunnerUp: true, runnerUp: player("IDN", "Put", 6) },
  ];
  return {
    id,
    createdAt: Date.now(),
    numGroups: 5,
    groups,
    eventName,
    round: 16,
    baseWinnerPositions: [1, 8, 9, 12, 16],
    baseRunnerUpPositions: [4, 5, 6, 13, 14],
    baseByePositions: [2, 3, 7, 10, 11, 15],
  };
}

function groupsPanel(): HTMLElement {
  const h2 = Array.from(document.body.querySelectorAll("h2")).find((h) =>
    h.textContent!.includes("Groups (5)")
  );
  const panel = h2?.closest('div[class*="md:w-1/2"]');
  if (!panel) throw new Error("groups panel not found");
  return panel as HTMLElement;
}

beforeEach(async () => {
  localStorage.clear();
  window.location.hash = "#/";
  await flush();
});

describe("Shell (R1: keep-alive visibility shell)", () => {
  it("exactly one page is visible per location", async () => {
    render(Shell);
    await flush();

    await drive("#/");
    expect(pageWrapper("positions")).not.toHaveClass("hidden");
    expect(pageWrapper("draw-prep")).toHaveClass("hidden");

    await drive("#/draw-prep");
    expect(pageWrapper("draw-prep")).not.toHaveClass("hidden");
    expect(pageWrapper("positions")).toHaveClass("hidden");

    await drive("#/draw-prep/draw/x");
    expect(pageWrapper("draw-prep")).not.toHaveClass("hidden");
    expect(pageWrapper("positions")).toHaveClass("hidden");

    await drive("#/");
    expect(pageWrapper("positions")).not.toHaveClass("hidden");
    expect(pageWrapper("draw-prep")).toHaveClass("hidden");
  });

  it("fresh load at #/: Do Draw mounts hidden in list mode and leaves Positions untouched", async () => {
    render(Shell);
    await flush();

    // The hidden page mounted in list mode (its list is rendered, just hidden).
    const list = document.querySelector('[role="region"][aria-label="My Draws"]');
    expect(list).not.toBeNull();

    // Whatever the hidden mount did, the visible page's DOM is unchanged by it.
    const before = pageWrapper("positions").innerHTML;
    await flush();
    await flush();
    expect(pageWrapper("positions").innerHTML).toBe(before);
  });
});

describe("Shell (R2: Do Draw tab returns to the sub-view you left)", () => {
  it("the Do Draw tab href carries the remembered editing sub-view and clears at the list", async () => {
    storageSave(seededState("mem-draw", "Memory Event"));
    render(Shell);
    await drive("#/draw-prep/draw/mem-draw");
    await screen.findByText("Group 1");

    await drive("#/");
    expect(document.querySelector('a[href="#/draw-prep/draw/mem-draw"]')).not.toBeNull();

    // Landing on the list updates the memory to list.
    await drive("#/draw-prep");
    await screen.findByRole("region", { name: "My Draws" });
    expect(document.querySelector('a[href="#/draw-prep"]')).not.toBeNull();
  });

  it("explicit Back to My Draws clears the memory", async () => {
    storageSave(seededState("mem-draw", "Memory Event"));
    render(Shell);
    await drive("#/draw-prep/draw/mem-draw");
    await screen.findByText("Group 1");

    fireEvent.click(screen.getByRole("button", { name: /Back to My Draws/ }));
    await screen.findByRole("region", { name: "My Draws" });

    await drive("#/");
    expect(document.querySelector('a[href="#/draw-prep"]')).not.toBeNull();
    expect(document.querySelector('a[href="#/draw-prep/draw/mem-draw"]')).toBeNull();
  });

  it("opening a fresh draw resets the mobile sub-tab to Groups", async () => {
    storageSave(seededState("draw-x", "First Event"));
    storageSave(seededState("draw-y", "Second Event"));
    render(Shell);
    await drive("#/draw-prep/draw/draw-x");
    await screen.findByText("Group 1");

    fireEvent.click(screen.getByRole("button", { name: "KO Chart" }));
    await flush();
    expect(groupsPanel()).toHaveClass("hidden"); // KO Chart active on draw X

    fireEvent.click(screen.getByRole("button", { name: /Back to My Draws/ }));
    await screen.findByRole("region", { name: "My Draws" });
    fireEvent.click(screen.getByRole("button", { name: /Second Event/ }));
    await screen.findByText("Group 1"); // draw Y's editing view

    // Y opened on Groups despite X sitting on KO Chart when we left it.
    expect(groupsPanel()).not.toHaveClass("hidden");
  });
});

describe("Shell (R3: tab highlighting matches the shown view)", () => {
  function tabs(): { positions: HTMLElement; doDraw: HTMLElement } {
    const anchors = document.querySelectorAll(".h-12 a");
    if (anchors.length !== 2) throw new Error("expected exactly two header tabs");
    return { positions: anchors[0] as HTMLElement, doDraw: anchors[1] as HTMLElement };
  }
  const active = (el: HTMLElement) => {
    expect(el).toHaveClass("border-white", "bg-red-700");
    expect(el).not.toHaveClass("border-transparent");
  };
  const inactive = (el: HTMLElement) => {
    expect(el).toHaveClass("border-transparent", "bg-red-600");
    expect(el).not.toHaveClass("border-white");
  };

  it("highlights Positions at #/ and on garbage hashes, Do Draw on every draw-prep route", async () => {
    storageSave(seededState("hl-draw", "Highlight Event"));
    render(Shell);

    await drive("#/");
    active(tabs().positions);
    inactive(tabs().doDraw);

    await drive("#/draw-prep");
    active(tabs().doDraw);
    inactive(tabs().positions);

    // The editing route highlights Do Draw — today's exact-match patterns leave
    // both tabs inactive there.
    await drive("#/draw-prep/draw/hl-draw");
    await screen.findByText("Group 1");
    active(tabs().doDraw);
    inactive(tabs().positions);

    // A garbage hash shows Positions, so Positions highlights too.
    await drive("#/nonsense");
    active(tabs().positions);
    inactive(tabs().doDraw);
  });
});

describe("Shell (R4: unknown locations render a sensible page)", () => {
  it("a draw-prep-prefixed garbage hash shows the Do Draw list, no redirect", async () => {
    render(Shell);
    await drive("#/draw-prep/foo");
    await flush();

    expect(pageWrapper("draw-prep")).not.toHaveClass("hidden");
    expect(pageWrapper("positions")).toHaveClass("hidden");
    // Parse fails -> list mode, and the hash is left alone.
    expect(screen.getByRole("region", { name: "My Draws" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#/draw-prep/foo");
  });

  it("a trailing-slash editing hash still resolves the draw", async () => {
    storageSave(seededState("ts-draw", "Trailing Event"));
    render(Shell);
    await drive("#/draw-prep/draw/ts-draw/");
    await flush();
    await screen.findByText("Group 1");
    expect(screen.getByDisplayValue("Tan A")).toBeInTheDocument();
  });
});

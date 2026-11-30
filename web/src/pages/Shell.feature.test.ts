import "@testing-library/jest-dom/vitest";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import { tick } from "svelte";
import Shell from "./Shell.svelte";

// R1: keep-alive visibility shell — both pages stay mounted; the location only
// toggles which wrapper is visible, and mounting the hidden page leaves the
// visible one untouched.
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

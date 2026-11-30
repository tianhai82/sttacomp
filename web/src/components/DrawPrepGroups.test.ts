import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/svelte";
import DrawPrepGroups from "./DrawPrepGroups.svelte";

afterEach(cleanup);

function makeGroups(count) {
  return Array.from({ length: count }, () => ({
    winner: { na: "", name: "", position: null },
    hasRunnerUp: true,
    runnerUp: { na: "", name: "", position: null },
  }));
}

describe("DrawPrepGroups", () => {
  it("renders one GroupCard per group", () => {
    const { container } = render(DrawPrepGroups, {
      props: {
        groups: makeGroups(4),
        availableWinnerPositions: [1, 4, 5, 8],
        availableRunnerUpPositionsPerGroup: [[2, 3], [2, 3], [2, 3], [2, 3]],
        onChange: vi.fn(),
        onExport: vi.fn(),
      },
    });
    expect(container.textContent).toContain("Group 1");
    expect(container.textContent).toContain("Group 2");
    expect(container.textContent).toContain("Group 3");
    expect(container.textContent).toContain("Group 4");
  });

  it("fires onExport when Export button clicked", async () => {
    const onExport = vi.fn();
    const { getByText } = render(DrawPrepGroups, {
      props: {
        groups: makeGroups(2),
        availableWinnerPositions: [],
        availableRunnerUpPositionsPerGroup: [],
        onChange: vi.fn(),
        onExport,
      },
    });
    await fireEvent.click(getByText("Export"));
    expect(onExport).toHaveBeenCalled();
  });

  it("untick keeps the runner-up's NA and name and clears only the position", async () => {
    const onChange = vi.fn();
    const groups = makeGroups(1);
    groups[0] = {
      winner: { na: "TAN", name: "Tan A", position: 1 },
      hasRunnerUp: true,
      runnerUp: { na: "MAS", name: "Ali", position: 13 },
    };
    const { container } = render(DrawPrepGroups, {
      props: {
        groups,
        availableWinnerPositions: [],
        availableRunnerUpPositionsPerGroup: [[]],
        onChange,
        onExport: vi.fn(),
      },
    });
    const box = container.querySelector("input[type='checkbox']")!;
    box.checked = false; // the browser flips the box before the handler runs
    await fireEvent.change(box);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0][0]).toEqual({
      winner: { na: "TAN", name: "Tan A", position: 1 },
      hasRunnerUp: false,
      runnerUp: { na: "MAS", name: "Ali", position: null },
    });
  });

  it("untick with no runner-up record keeps the record absent", async () => {
    const onChange = vi.fn();
    const groups = makeGroups(1);
    groups[0].hasRunnerUp = false;
    groups[0].runnerUp = null;
    const { container } = render(DrawPrepGroups, {
      props: {
        groups,
        availableWinnerPositions: [],
        availableRunnerUpPositionsPerGroup: [[]],
        onChange,
        onExport: vi.fn(),
      },
    });
    const box = container.querySelector("input[type='checkbox']")!;
    box.checked = false;
    await fireEvent.change(box);
    expect(onChange.mock.calls[0][0][0]).toEqual({
      winner: { na: "", name: "", position: null },
      hasRunnerUp: false,
      runnerUp: null,
    });
  });

});

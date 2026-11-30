import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/svelte";
import GroupCard from "./GroupCard.svelte";

afterEach(cleanup);

function makeGroup(overrides = {}) {
  return {
    winner: { na: "", name: "", position: null },
    hasRunnerUp: true,
    runnerUp: { na: "", name: "", position: null },
    ...overrides,
  };
}

describe("GroupCard", () => {
  it("renders group index", () => {
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup(),
        groupIndex: 3,
        availableWinnerPositions: [1, 4, 5, 8],
        availableRunnerUpPositions: [2, 3, 6, 7],
        onUpdate: vi.fn(),
      },
    });
    expect(container.textContent).toContain("Group 3");
  });

  it("shows available winner positions in dropdown", () => {
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup(),
        groupIndex: 1,
        availableWinnerPositions: [1, 4, 5, 8],
        availableRunnerUpPositions: [2, 3],
        onUpdate: vi.fn(),
      },
    });
    const select = container.querySelectorAll("select")[0];
    const options = Array.from(select.options).map(o => o.value);
    expect(options).toContain("1");
    expect(options).toContain("4");
    expect(options).toContain("5");
    expect(options).toContain("8");
  });

  it("calls onUpdate when winner name is entered", async () => {
    const onUpdate = vi.fn();
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup(),
        groupIndex: 1,
        availableWinnerPositions: [],
        availableRunnerUpPositions: [],
        onUpdate,
      },
    });
    const inputs = container.querySelectorAll("input[type='text']");
    const nameInput = inputs[1]; // second text input is winner name
    await fireEvent.input(nameInput, { target: { value: "Player A" } });
    expect(onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        groupIndex: 0,
        field: "winner",
        value: expect.objectContaining({ name: "Player A" }),
      })
    );
  });

  it("hides runner-up row when hasRunnerUp is false", () => {
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup({ hasRunnerUp: false, runnerUp: null }),
        groupIndex: 1,
        availableWinnerPositions: [],
        availableRunnerUpPositions: [],
        onUpdate: vi.fn(),
      },
    });
    const spans = container.querySelectorAll("span");
    const runnerUpLabels = Array.from(spans).filter(s => s.textContent === "Runner-up");
    expect(runnerUpLabels.length).toBe(0);
  });

  it("shows runner-up row when hasRunnerUp is true", () => {
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup({ hasRunnerUp: true, runnerUp: { na: "", name: "", position: null } }),
        groupIndex: 1,
        availableWinnerPositions: [],
        availableRunnerUpPositions: [3],
        onUpdate: vi.fn(),
      },
    });
    const spans = container.querySelectorAll("span");
    const runnerUpLabels = Array.from(spans).filter(s => s.textContent === "Runner-up");
    expect(runnerUpLabels.length).toBeGreaterThan(0);
  });

  it("ticking keeps the existing runner-up record instead of blanking it", async () => {
    const onUpdate = vi.fn();
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup({
          hasRunnerUp: false,
          runnerUp: { na: "MAS", name: "Ali", position: null },
        }),
        groupIndex: 1,
        availableWinnerPositions: [],
        availableRunnerUpPositions: [],
        onUpdate,
      },
    });
    const box = container.querySelector("input[type='checkbox']")!;
    box.checked = true; // the browser flips the box before the handler runs
    await fireEvent.change(box);
    expect(onUpdate).toHaveBeenCalledWith({
      groupIndex: 0,
      field: "hasRunnerUp",
      value: true,
    });
  });

  it("ticking a group with no runner-up record creates an empty record", async () => {
    const onUpdate = vi.fn();
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup({ hasRunnerUp: false, runnerUp: null }),
        groupIndex: 1,
        availableWinnerPositions: [],
        availableRunnerUpPositions: [],
        onUpdate,
      },
    });
    const box = container.querySelector("input[type='checkbox']")!;
    box.checked = true;
    await fireEvent.change(box);
    expect(onUpdate).toHaveBeenCalledWith({
      groupIndex: 0,
      field: "hasRunnerUp",
      value: true,
      runnerUp: { na: "", name: "", position: null },
    });
  });

  describe("untick asks first", () => {
    beforeEach(() => {
      vi.stubGlobal("confirm", vi.fn(() => false));
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const namedGroup = makeGroup({
      winner: { na: "", name: "", position: 1 },
      runnerUp: { na: "MAS", name: "Ali", position: null },
    });

    function renderCard(props = {}) {
      const onUpdate = vi.fn();
      const rendered = render(GroupCard, {
        props: {
          group: namedGroup,
          groupIndex: 3,
          availableWinnerPositions: [],
          availableRunnerUpPositions: [],
          onUpdate,
          ...props,
        },
      });
      return { onUpdate, ...rendered };
    }

    async function untick(container: HTMLElement) {
      const box = container.querySelector("input[type='checkbox']")!;
      box.checked = false; // the browser flips the box before the handler runs
      await fireEvent.change(box);
      return box as HTMLInputElement;
    }

    it("asks before an untick that affects something and dispatches on OK", async () => {
      vi.mocked(confirm).mockReturnValue(true);
      const { container, onUpdate } = renderCard({
        untickEffect: { recordHasDetails: true, clearsRunnerUpOf: [1] },
      });
      await untick(container);
      expect(confirm).toHaveBeenCalledWith(
        "Remove the runner-up of Group 3 from the draw? Their name is kept in case you tick this again. Their position will be cleared. This will also clear the drawn runner-up position of Group 2."
      );
      expect(onUpdate).toHaveBeenCalledWith({
        groupIndex: 2,
        field: "hasRunnerUp",
        value: false,
      });
    });

    it("lists every other group the untick would clear", async () => {
      vi.mocked(confirm).mockReturnValue(true);
      const { container, onUpdate } = renderCard({
        untickEffect: { recordHasDetails: true, clearsRunnerUpOf: [1, 4] },
      });
      await untick(container);
      expect(confirm).toHaveBeenCalledWith(
        "Remove the runner-up of Group 3 from the draw? Their name is kept in case you tick this again. Their position will be cleared. This will also clear the drawn runner-up positions of Groups 2 and 5."
      );
      expect(onUpdate).toHaveBeenCalled();
    });

    it("names only the other group when the own record was emptied", async () => {
      vi.mocked(confirm).mockReturnValue(true);
      const { container } = renderCard({
        untickEffect: { recordHasDetails: false, clearsRunnerUpOf: [1] },
      });
      await untick(container);
      expect(confirm).toHaveBeenCalledWith(
        "Remove the runner-up of Group 3 from the draw? This will also clear the drawn runner-up position of Group 2."
      );
    });

    it("applies a harmless untick immediately without a dialog", async () => {
      const { container, onUpdate } = renderCard({
        untickEffect: { recordHasDetails: false, clearsRunnerUpOf: [] },
      });
      await untick(container);
      expect(confirm).not.toHaveBeenCalled();
      expect(onUpdate).toHaveBeenCalledWith({
        groupIndex: 2,
        field: "hasRunnerUp",
        value: false,
      });
    });

    it("cancelling changes nothing and the box shows ticked again", async () => {
      const { container, onUpdate } = renderCard({
        untickEffect: { recordHasDetails: true, clearsRunnerUpOf: [1] },
      });
      const box = await untick(container);
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(onUpdate).not.toHaveBeenCalled();
      expect(box.checked).toBe(true);
    });

    it("ticking never asks, even when the effect names another group", async () => {
      vi.mocked(confirm).mockReturnValue(false);
      const { container, onUpdate } = renderCard({
        group: namedGroup,
        untickEffect: { recordHasDetails: true, clearsRunnerUpOf: [1] },
      });
      const box = container.querySelector("input[type='checkbox']")! as HTMLInputElement;
      box.checked = true;
      await fireEvent.change(box);
      expect(confirm).not.toHaveBeenCalled();
      expect(onUpdate).toHaveBeenCalledWith({
        groupIndex: 2,
        field: "hasRunnerUp",
        value: true,
      });
    });

    it("a card without an untickEffect behaves as if nothing is affected", async () => {
      const { container, onUpdate } = renderCard();
      await untick(container);
      expect(confirm).not.toHaveBeenCalled();
      expect(onUpdate).toHaveBeenCalledWith({
        groupIndex: 2,
        field: "hasRunnerUp",
        value: false,
      });
    });
  });
});

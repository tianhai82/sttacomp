import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, cleanup, screen } from "@testing-library/svelte";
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

  it("shows available winner positions in dropdown", async () => {
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup(),
        groupIndex: 1,
        availableWinnerPositions: [1, 4, 5, 8],
        availableRunnerUpPositions: [2, 3],
        onUpdate: vi.fn(),
      },
    });
    const input = container.querySelector("input[role='combobox']")!;
    await fireEvent.focus(input);
    const options = Array.from(
      container.querySelectorAll('[role="option"]')
    ).map(o => o.textContent!.trim());
    expect(options).toContain("1");
    expect(options).toContain("4");
    expect(options).toContain("5");
    expect(options).toContain("8");
  });

  it("shows the committed own position in the dropdown even when unavailable", async () => {
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup({ winner: { na: "", name: "", position: 9 } }),
        groupIndex: 1,
        availableWinnerPositions: [1, 4, 5, 8], // 9 is this card's own committed slot
        availableRunnerUpPositions: [2, 3],
        onUpdate: vi.fn(),
      },
    });
    const input = container.querySelector("input[role='combobox']")!;
    await fireEvent.focus(input);
    const options = Array.from(container.querySelectorAll('[role="option"]')).map(
      (o) => o.textContent!.trim()
    );
    expect(options).toEqual(expect.arrayContaining(["1", "4", "5", "8", "9"]));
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

  it("picking a winner position dispatches the same payload the select emitted", async () => {
    const onUpdate = vi.fn();
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup(),
        groupIndex: 1,
        availableWinnerPositions: [5],
        availableRunnerUpPositions: [],
        onUpdate,
      },
    });
    const input = container.querySelector("input[role='combobox']")!;
    await fireEvent.focus(input);
    await fireEvent.input(input, { target: { value: "5" } });
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        groupIndex: 0,
        field: "winner",
        value: expect.objectContaining({ position: 5 }),
      })
    );
  });

  it("picking a runner-up position dispatches the same payload the select emitted", async () => {
    const onUpdate = vi.fn();
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup({
          winner: { na: "", name: "", position: 1 },
          runnerUp: { na: "", name: "", position: null },
        }),
        groupIndex: 2,
        availableWinnerPositions: [],
        availableRunnerUpPositions: [3],
        onUpdate,
      },
    });
    const input = screen.getByRole("combobox", { name: "Group 2 runner-up position" });
    await fireEvent.focus(input);
    await fireEvent.input(input, { target: { value: "3" } });
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        groupIndex: 1,
        field: "runnerUp",
        value: expect.objectContaining({ position: 3 }),
      })
    );
  });

  it("clearing a winner position with × dispatches position null like the empty option did", async () => {
    const onUpdate = vi.fn();
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup({ winner: { na: "", name: "", position: 5 } }),
        groupIndex: 1,
        availableWinnerPositions: [],
        availableRunnerUpPositions: [],
        onUpdate,
      },
    });
    const button = screen.getByRole("button", { name: "Clear Group 1 winner position" });
    await fireEvent.mouseDown(button);
    expect(onUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        groupIndex: 0,
        field: "winner",
        value: expect.objectContaining({ position: null }),
      })
    );
  });

  it("the runner-up picker is disabled while its group's winner is unplaced", () => {
    const { container } = render(GroupCard, {
      props: {
        group: makeGroup({ winner: { na: "", name: "", position: null } }),
        groupIndex: 1,
        availableWinnerPositions: [1],
        availableRunnerUpPositions: [3],
        onUpdate: vi.fn(),
      },
    });
    const inputs = container.querySelectorAll("input[role='combobox']");
    expect(inputs[1].disabled).toBe(true);
    expect(inputs[0].disabled).toBe(false);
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

  describe("toggle on the title line", () => {
    function renderCard(props = {}) {
      const onUpdate = vi.fn();
      const rendered = render(GroupCard, {
        props: {
          group: makeGroup({
            winner: { na: "", name: "", position: 1 },
            runnerUp: { na: "MAS", name: "Ali", position: null },
          }),
          groupIndex: 3,
          availableWinnerPositions: [],
          availableRunnerUpPositions: [],
          untickEffect: { recordHasDetails: true, clearsRunnerUpOf: [1] },
          onUpdate,
          ...props,
        },
      });
      return { onUpdate, ...rendered };
    }

    it("holds the box and the words in one content-sized label beside the title", () => {
      const { container } = renderCard();
      const box = container.querySelector("input[type='checkbox']")!;
      const label = box.closest("label")!;
      expect(label.textContent!.trim()).toBe("Has runner-up");
      // the label contains nothing but the checkbox and the words
      expect(label.querySelectorAll("input, select, button, textarea").length).toBe(1);
      const heading = Array.from(container.querySelectorAll("h3")).find(
        (h) => h.textContent!.trim() === "Group 3"
      )!;
      // the label sits beside the group title, not inside the heading
      expect(label).not.toBe(heading);
      expect(heading.parentElement).toBe(label.parentElement);
    });

    it("the heading reads the group alone and the box names the group", () => {
      const { container } = renderCard();
      const heading = Array.from(container.querySelectorAll("h3")).find(
        (h) => h.textContent!.trim() === "Group 3"
      )!;
      expect(heading.textContent!.trim()).toBe("Group 3");
      expect(
        screen.getByRole("checkbox", { name: "Group 3 has runner-up" })
      ).toBeInTheDocument();
    });

    it("no checkbox sits between the Winner row and the Runner-up row", () => {
      const { container } = renderCard();
      // exactly one checkbox, above the Winner row
      const boxes = container.querySelectorAll("input[type='checkbox']");
      expect(boxes.length).toBe(1);
      const heading = Array.from(container.querySelectorAll("h3"))[0];
      const titleRow = heading.parentElement!;
      const winnerRow = titleRow.nextElementSibling!;
      expect(winnerRow.textContent).toContain("Winner");
      expect(titleRow.compareDocumentPosition(winnerRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("clicking the words unticks through the same confirm path as the box", async () => {
      vi.stubGlobal("confirm", vi.fn(() => true));
      const { container, onUpdate } = renderCard();
      const words = Array.from(container.querySelectorAll("span")).find(
        (s) => s.textContent === "Has runner-up"
      )!;
      await fireEvent.click(words);
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(onUpdate).toHaveBeenCalledWith({
        groupIndex: 2,
        field: "hasRunnerUp",
        value: false,
      });
      vi.unstubAllGlobals();
    });

    it("clicking the title line to the right of the words does nothing", async () => {
      vi.stubGlobal("confirm", vi.fn(() => false));
      const { container, onUpdate } = renderCard();
      const heading = Array.from(container.querySelectorAll("h3"))[0];
      await fireEvent.click(heading.parentElement!);
      expect(confirm).not.toHaveBeenCalled();
      expect(onUpdate).not.toHaveBeenCalled();
      vi.unstubAllGlobals();
    });

    it("clicking the words on an unticked group ticks it with no dialog", async () => {
      vi.stubGlobal("confirm", vi.fn(() => false));
      const { container, onUpdate } = renderCard({
        group: makeGroup({ hasRunnerUp: false, runnerUp: null }),
        untickEffect: { recordHasDetails: true, clearsRunnerUpOf: [1] },
      });
      const words = Array.from(container.querySelectorAll("span")).find(
        (s) => s.textContent === "Has runner-up"
      )!;
      await fireEvent.click(words);
      expect(confirm).not.toHaveBeenCalled();
      expect(onUpdate).toHaveBeenCalledWith({
        groupIndex: 2,
        field: "hasRunnerUp",
        value: true,
        runnerUp: { na: "", name: "", position: null },
      });
      vi.unstubAllGlobals();
    });
  });
});

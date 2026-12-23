import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup, screen } from "@testing-library/svelte";
import PositionCombobox from "./PositionCombobox.svelte";

afterEach(cleanup);

function renderCombobox(props = {}) {
  const onCommit = vi.fn();
  const rendered = render(PositionCombobox, {
    props: {
      positions: [1, 4, 5, 8],
      value: null,
      disabled: false,
      label: "Group 1 winner position",
      onCommit,
      ...props,
    },
  });
  const input = screen.getByRole("combobox", { name: "Group 1 winner position" });
  return { onCommit, input, ...rendered };
}

async function type(input: HTMLInputElement, text: string) {
  await fireEvent.input(input, { target: { value: text } });
}

async function press(input: HTMLInputElement, key: string) {
  await fireEvent.keyDown(input, { key });
}

function optionTexts(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('[role="option"]')).map(
    (o) => o.textContent!.trim()
  );
}

describe("PositionCombobox — R1 typable prefix-filtered picker", () => {
  it("lists every available position when focused with empty text", async () => {
    const { container, input } = renderCombobox();
    await fireEvent.focus(input);
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(optionTexts(container)).toEqual(["1", "4", "5", "8"]);
    expect(screen.getByRole("listbox")).toHaveClass("min-w-full");
  });

  it("blurs the input when clearing with × so clicking back in reopens the dropdown", async () => {
    const { onCommit, input } = renderCombobox({ value: 5 });
    input.focus();
    await fireEvent.focus(input);
    const clearButton = screen.getByRole("button", { name: "Clear Group 1 winner position" });
    await fireEvent.mouseDown(clearButton);
    expect(onCommit).toHaveBeenCalledWith(null);
    expect(document.activeElement).not.toBe(input);
    expect(input.getAttribute("aria-expanded")).toBe("false");

    input.focus();
    await fireEvent.focus(input);
    expect(input.getAttribute("aria-expanded")).toBe("true");
  });

  it("filters by prefix as digits are typed", async () => {
    const { container, input } = renderCombobox();
    await fireEvent.focus(input);
    await type(input, "4");
    expect(optionTexts(container)).toEqual(["4"]);
    await type(input, "48");
    expect(optionTexts(container)).toEqual([]);
    expect(container.textContent).toContain("No match");
  });

  it("ignores non-digit keystrokes", async () => {
    const { container, input } = renderCombobox();
    await fireEvent.focus(input);
    await type(input, "4x");
    expect(input.value).toBe("4");
    expect(optionTexts(container)).toEqual(["4"]);
    // digits typed after a stripped keystroke still filter normally
    await type(input, "45");
    expect(input.value).toBe("45");
    expect(optionTexts(container)).toEqual([]);
    expect(container.textContent).toContain("No match");
  });

  it("commits the highlighted option on Enter with the same payload shape", async () => {
    const { onCommit, input } = renderCombobox();
    await fireEvent.focus(input);
    await type(input, "5");
    await press(input, "Enter");
    expect(onCommit).toHaveBeenCalledWith(5);
  });

  it("keeps in-flight typing when the positions pool changes externally", async () => {
    const { container, input, rerender } = renderCombobox();
    await fireEvent.focus(input);
    await type(input, "1");
    expect(input.value).toBe("1");
    expect(input.getAttribute("aria-expanded")).toBe("true");

    await rerender({ positions: [4, 5, 8], value: null });

    expect(input.value).toBe("1");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    // "1" no longer prefix-matches the new pool
    expect(optionTexts(container)).toEqual([]);
  });

  it("exposes the combobox accessibility contract", async () => {
    const { container, input, rerender } = renderCombobox();
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.getAttribute("aria-controls")).toBeTruthy();
    const listbox = container.querySelector('[role="listbox"]')!;
    expect(listbox).toBeTruthy();
    expect(listbox.getAttribute("id")).toBe(input.getAttribute("aria-controls"));
    // the listbox stays in the DOM even while closed
    const options = container.querySelectorAll('[role="option"]');
    expect(options.length).toBe(4);
    // the committed option carries aria-selected
    await rerender({ positions: [1, 4, 5, 8], value: 4 });
    const selected = Array.from(
      container.querySelectorAll('[role="option"][aria-selected="true"]')
    );
    expect(selected.map((o) => o.textContent!.trim())).toEqual(["4"]);
  });

  it("renders no type attribute on the input", () => {
    const { input } = renderCombobox();
    expect(input.hasAttribute("type")).toBe(false);
  });

  it("focus selects the committed value for overwrite", async () => {
    const { input } = renderCombobox({ value: 5 });
    await fireEvent.focus(input);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(1); // "5" fully selected
  });
});

describe("PositionCombobox — R2 commit and revert semantics", () => {
  const bigPool = [1, 8, 9, 12, 16];

  it("arrows move the highlight and Enter commits the highlighted match", async () => {
    const { onCommit, input } = renderCombobox({ positions: bigPool });
    await fireEvent.focus(input);
    await type(input, "1"); // matches 1, 12, 16
    await press(input, "ArrowDown");
    await press(input, "ArrowDown"); // highlight lands on 16
    await press(input, "Enter");
    expect(onCommit).toHaveBeenCalledWith(16);
  });

  it("Enter with the default highlight commits the first match", async () => {
    const { onCommit, input } = renderCombobox({ positions: bigPool });
    await fireEvent.focus(input);
    await type(input, "1");
    await press(input, "Enter");
    expect(onCommit).toHaveBeenCalledWith(1);
  });

  it("Enter with zero matches dispatches nothing and keeps the dropdown open", async () => {
    const { onCommit, container, input } = renderCombobox({ positions: bigPool });
    await fireEvent.focus(input);
    await type(input, "99");
    await press(input, "Enter");
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(container.textContent).toContain("No match");
  });

  it("blur with an ambiguous query reverts to the committed value", async () => {
    const { onCommit, input } = renderCombobox({ positions: bigPool, value: 8 });
    await fireEvent.focus(input);
    await type(input, "1"); // three matches, nothing chosen
    await fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.value).toBe("8");
  });

  it("blur with a unique match commits it", async () => {
    const { onCommit, input, rerender } = renderCombobox({ positions: bigPool });
    await fireEvent.focus(input);
    await type(input, "16");
    await fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(16);
    // the parent applies the commit; display follows the value prop
    await rerender({ positions: bigPool, value: 16 });
    expect(input.value).toBe("16");
  });

  it("blur with no matches keeps the committed value and dispatches nothing", async () => {
    const { onCommit, input } = renderCombobox({ positions: bigPool, value: 8 });
    await fireEvent.focus(input);
    await type(input, "99");
    await fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.value).toBe("8");
  });

  it("Esc reverts to the committed value and closes without dispatching", async () => {
    const { onCommit, input } = renderCombobox({ positions: bigPool, value: 8 });
    await fireEvent.focus(input);
    await type(input, "9");
    await press(input, "Escape");
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.value).toBe("8");
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("skips no-op commits when the match equals the committed value", async () => {
    const { onCommit, input } = renderCombobox({ positions: bigPool, value: 12 });
    await fireEvent.focus(input);
    await type(input, "12");
    await press(input, "Enter");
    expect(onCommit).not.toHaveBeenCalled();
    await fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("an untouched focus + blur dispatches nothing", async () => {
    const { onCommit, input } = renderCombobox({ positions: [13] });
    await fireEvent.focus(input);
    await fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("blur after typing and deleting back to empty dispatches nothing, even on a one-option pool", async () => {
    const { onCommit, input } = renderCombobox({ positions: [13] });
    await fireEvent.focus(input);
    await type(input, "1");
    await type(input, "");
    await fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("an untouched focus + Enter dispatches nothing", async () => {
    const { onCommit, input } = renderCombobox();
    await fireEvent.focus(input);
    await press(input, "Enter");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("an external value change keeps in-flight typing and applies normal rules on blur", async () => {
    const { onCommit, input, rerender } = renderCombobox({ positions: bigPool, value: 8 });
    await fireEvent.focus(input);
    await type(input, "16");
    // another card's commit cascades a value change on this picker
    await rerender({ positions: bigPool, value: null });
    expect(input.value).toBe("16"); // the referee's typing wins
    await fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(16); // unique match still commits
  });
});

describe("PositionCombobox — R3 clearing a committed position", () => {
  function clearButton() {
    return screen.getByRole("button", { name: "Clear Group 1 winner position" });
  }

  it("the × button clears the committed position with a null payload", async () => {
    const { onCommit, input, rerender } = renderCombobox({ value: 5 });
    await fireEvent.mouseDown(clearButton());
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(null);
    // the parent applies the clear; the input returns to its placeholder
    await rerender({ positions: [1, 4, 5, 8], value: null });
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("Position");
  });

  it("no × renders when nothing is committed", () => {
    renderCombobox();
    expect(screen.queryByRole("button", { name: "Clear Group 1 winner position" })).toBeNull();
  });

  it("keeps × clearable while the input stays disabled when a value is committed", async () => {
    const { onCommit, input } = renderCombobox({ value: 5, disabled: true });
    expect(input.disabled).toBe(true);
    await fireEvent.mouseDown(clearButton());
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(null);

    cleanup();
    const { input: emptyInput } = renderCombobox({ value: null, disabled: true });
    expect(emptyInput.disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Clear Group 1 winner position" })).toBeNull();
  });

  it("activating × with an in-flight unique query dispatches only the clear", async () => {
    const { onCommit, input } = renderCombobox({ value: 5 });
    await fireEvent.focus(input);
    await type(input, "1"); // unique in-flight match
    await fireEvent.mouseDown(clearButton());
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(null); // the query was never blur-committed
  });
});

describe("PositionCombobox — R4 guard: only pool positions committable", () => {
  it("no commit path can produce a number outside the pool", async () => {
    const { onCommit, container, input } = renderCombobox();
    // Enter and blur on a nonexistent number dispatch nothing
    await fireEvent.focus(input);
    await type(input, "48");
    await press(input, "Enter");
    await fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    // the only clickable dispatch is a pool member
    const opts = container.querySelectorAll('[role="option"]');
    await fireEvent.mouseDown(opts[opts.length - 1]);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(8);
  });

  it("shows the committed value as display text even when absent from the pool", () => {
    // the re-add-own rule lives in GroupCard's derivation; the component renders
    // exactly the pool it is given while displaying the committed number
    const { input } = renderCombobox({ positions: [1, 4, 5, 8], value: 9 });
    expect(input.value).toBe("9");
  });
});

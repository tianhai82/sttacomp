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

    await rerender({ props: { positions: [4, 5, 8], value: null } });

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
    await rerender({ props: { positions: [1, 4, 5, 8], value: 4 } });
    const selected = Array.from(
      container.querySelectorAll('[role="option"][aria-selected="true"]')
    );
    expect(selected.map((o) => o.textContent!.trim())).toEqual(["4"]);
  });

  it("renders no type attribute on the input", () => {
    const { input } = renderCombobox();
    expect(input.hasAttribute("type")).toBe(false);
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
    await rerender({ props: { positions: bigPool, value: 16 } });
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

  it("an external value change keeps in-flight typing and applies normal rules on blur", async () => {
    const { onCommit, input, rerender } = renderCombobox({ positions: bigPool, value: 8 });
    await fireEvent.focus(input);
    await type(input, "16");
    // another card's commit cascades a value change on this picker
    await rerender({ props: { positions: bigPool, value: null } });
    expect(input.value).toBe("16"); // the referee's typing wins
    await fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledWith(16); // unique match still commits
  });
});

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

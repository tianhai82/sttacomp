import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

// R1: red brand-colored favicon — the tab icon renders the paddle motif in the
// app's brand red (#dc2626), with the PNG retained as fallback. The probe reads
// the same assets the browser reads: web/public/favicon.svg and web/index.html.
const read = (rel: string) =>
  readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

describe("favicon (R1: red brand-colored favicon)", () => {
  const svg = read("../public/favicon.svg");
  const html = read("../index.html");

  it("renders the paddle motif in the brand red", () => {
    expect(svg).toContain("#dc2626");
    // The same two paddle paths as the header logo (Logo.svelte motif).
    expect(svg).toMatch(/d="M165\.877,215\.476/);
    expect(svg).toMatch(/d="M401\.643,363\.635/);
  });

  it("links the SVG favicon ahead of the PNG fallback", () => {
    const svgLink = html.indexOf('rel="icon" type="image/svg+xml"');
    const pngLink = html.indexOf('rel="icon" type="image/png"');
    expect(svgLink).toBeGreaterThan(-1);
    expect(html).toContain('href="/favicon.svg"');
    expect(pngLink).toBeGreaterThan(svgLink);
  });
});

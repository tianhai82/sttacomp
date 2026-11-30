# Progress: favicon-color

Design: docs/plans/2026-11-30-favicon-color/favicon-color-design.md

Branch: favicon-color

Setup: n/a

Started: 2026-11-30T00:00:00Z

Last updated: 2026-11-30T14:50:47.212Z

Feature phase: done

## Requirements
| # | Done | Requirement | Per-req ceremony | Commit |
|---|------|-------------|-----------------|--------|
| 1 | ✅ | Red brand-colored favicon | — | 3537601 |

## Execution summary
| R# | Requirement | How it was built | Deviated? | Evidence |
|----|-------------|------------------|-----------|----------|
| 1 | Red brand-colored favicon | Added web/public/favicon.svg (the exact Logo.svelte paddle paths wrapped in fill #dc2626) and linked it in web/index.html ahead of the PNG fallback; a two-probe feature test reads both assets like the browser does. | — | Commit 3537601; full suite 192/192 green (17 files) including src/favicon.feature.test.ts asserting fill #dc2626 and SVG-link-before-PNG |

## Deviation records

- **Feature review ran inline without a review packet** (human-authorized 2026-11-30): the kit's
  `build-review-packet.mjs` requires a `## Requirements` section, which the trivial design
  format deliberately omits, so the helper cannot parse a correct trivial doc (helper exit 1:
  "expected one Requirements section; found 0"). Per the human's choice, the `inline` review
  runs directly over the recorded diff carrying the criteria verbatim from the design doc.
  Kit-level follow-up: teach the packet helper the trivial format.

## Code digest

<!-- Written once, after the feature review passes; never back-filled per requirement. -->

### Summary
The tab icon now renders the header-logo paddle motif in the app's brand red (#dc2626) instead
of an all-black silhouette: a new `web/public/favicon.svg` carries the exact logo paths, and
`web/index.html` links it ahead of the PNG, which remains the fallback for engines without
SVG favicon support. A two-probe feature test reads the same assets the browser reads.

### Flow
- **Spine** — `web/index.html icon link -> [R1] /favicon.svg -> <g fill="#dc2626"> renders red paddle in tab`
- **Branches**
  - `engine without SVG favicon support -> falls through to PNG link (unchanged asset)` [R1] — was: PNG only, black glyph
- **Side effects** — reads: `web/public/favicon.svg`, `web/index.html` (test probes) · writes: none
### Gotchas
- The SVG is a frozen snapshot of today's Logo paths — future Logo edits won't propagate
  automatically; the test pins the path data, so drift surfaces as a test failure, not silence.
- `web/dist/index.html` (committed ride-along d88e3a4) still references the pre-favicon build
  assets; the next `./deploy.sh` rebuild refreshes it, and the live red-paddle check happens then.
### Key files
- `web/public/favicon.svg` — new asset: logo paddle paths, brand-red fill
- `web/index.html` — SVG icon link added ahead of the PNG fallback
- `web/src/favicon.feature.test.ts` — new: asserts fill color + link order

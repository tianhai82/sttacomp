# Design: Favicon color

In short: the browser-tab favicon is an all-black paddle silhouette (`web/public/favicon.png`)
that reads as a gray blob at 16px; recolor it to the app's brand red `#dc2626` (the header
`bg-red-600` / button red) by adding `web/public/favicon.svg` generated from the exact paddle
paths in `web/src/components/Logo.svelte` with `fill="#dc2626"`, and link it in
`web/index.html` ahead of the existing PNG (kept as fallback).

### R1: Red brand-colored favicon
The tab icon renders the paddle motif in the app's brand red instead of black, with the PNG
retained as a fallback for engines without SVG favicon support.

**Acceptance criteria**
- Given `web/public/favicon.svg`, When its content is inspected, Then the paddle paths carry
  `fill="#dc2626"` (grep-observable).
- Given `web/index.html`, Then an SVG favicon link (`type="image/svg+xml"`, `href="/favicon.svg"`)
  precedes the existing PNG link (grep-observable).
- Given the app served in a browser, When the tab renders, Then the favicon shows the red
  paddle motif (browser-observable).

### Checkpoints: none
### Review: skip

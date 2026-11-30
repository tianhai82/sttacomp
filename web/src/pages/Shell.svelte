<script>
  import { router, link } from "svelte-spa-router";
  import active from "svelte-spa-router/active";
  import Logo from "../components/Logo.svelte";
  import Draw from "./Draw.svelte";
  import DrawPrep from "./DrawPrep.svelte";

  const DO_DRAW_RE = /^\/draw-prep/;
  // Trailing slash tolerated, matching the replaced router's regexparam pattern.
  const EDIT_RE = /^\/draw-prep\/draw\/([^/]+)\/?$/;

  // Remembered Do Draw sub-route: updated only while inside Do Draw, so a
  // round-trip through Positions returns to the exact view (list or editing)
  // you left. Clear-on-back falls out: backToList/resetDraw push /draw-prep,
  // which updates the memory to list.
  let doDrawId = $state(null);
  $effect(() => {
    if (DO_DRAW_RE.test(router.location)) {
      const m = router.location.match(EDIT_RE);
      doDrawId = m ? m[1] : null;
    }
  });

  // Always #-prefixed: the link action prefixes only at action init, so a bare
  // path href would leak into the DOM once reactive (404s on direct open).
  let doDrawHref = $derived("#" + (doDrawId ? `/draw-prep/draw/${doDrawId}` : "/draw-prep"));
  let inDoDraw = $derived(DO_DRAW_RE.test(router.location));
</script>

<div
  class="h-12 shadow-lg bg-red-600 flex justify-between items-center pl-4 md:pl-6 pr-3">
  <h1 class="text-white font-bold text-lg flex items-center">
    <Logo />
    <span class="hidden sm:inline">Table Tennis Draw Helper</span>
    <span class="sm:hidden text-base">TT Draw</span>
  </h1>
  <div class="flex h-full">
    <a
      href="/"
      use:link
      use:active={{ path: /^\/(?!draw-prep)/, className: "border-white bg-red-700", inactiveClassName: "border-transparent bg-red-600" }}
      class="h-full text-white ripple focus:outline-none px-3 border-b-2 flex items-center">
      <span class="hidden sm:inline">Draw Positions</span>
      <span class="sm:hidden text-sm">Positions</span>
    </a>
    <a
      href={doDrawHref}
      use:link
      use:active={{ path: /^\/draw-prep/, className: "border-white bg-red-700", inactiveClassName: "border-transparent bg-red-600" }}
      class="h-full text-white ripple focus:outline-none px-3 border-b-2 flex items-center">
      <span class="hidden sm:inline">Do Draw</span>
      <span class="sm:hidden text-sm">Draw</span>
    </a>
  </div>
</div>

<div class:hidden={inDoDraw} data-page="positions">
  <Draw />
</div>
<div class:hidden={!inDoDraw} data-page="draw-prep">
  <DrawPrep params={{ id: doDrawId }} />
</div>

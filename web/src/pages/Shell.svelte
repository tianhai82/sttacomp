<script>
  import { router, link, active } from "svelte-spa-router";
  import Logo from "../components/Logo.svelte";
  import Draw from "./Draw.svelte";
  import DrawPrep from "./DrawPrep.svelte";

  const DO_DRAW_RE = /^\/draw-prep/;
  // Trailing slash tolerated, matching the replaced router's regexparam pattern.
  const EDIT_RE = /^\/draw-prep\/draw\/([^/]+)\/?$/;

  let inDoDraw = $derived(DO_DRAW_RE.test(router.location));
  let currentDrawId = $derived.by(() => {
    const m = router.location.match(EDIT_RE);
    return m ? m[1] : null;
  });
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
      use:active={{ path: "/", className: "border-white bg-red-700", inactiveClassName: "border-transparent bg-red-600" }}
      class="h-full text-white ripple focus:outline-none px-3 border-b-2 flex items-center">
      <span class="hidden sm:inline">Draw Positions</span>
      <span class="sm:hidden text-sm">Positions</span>
    </a>
    <a
      href="#/draw-prep"
      use:link
      use:active={{ path: "/draw-prep", className: "border-white bg-red-700", inactiveClassName: "border-transparent bg-red-600" }}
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
  <DrawPrep params={{ id: currentDrawId }} />
</div>

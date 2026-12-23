<script>
  // Typable, prefix-filtered position picker replacing the native selects.
  // The pool (`positions`) is the guarded list GroupCard derives; only its
  // members can ever be committed.
  let { positions = [], value = null, disabled = false, label, onCommit } = $props();

  const uid = $props.id();
  const listId = `position-list-${uid}`;

  let query = $state(""); // the digits typed since the last commit/revert
  let edited = $state(false); // the picker was edited since focus
  let open = $state(false);
  let activeIndex = $state(0);
  let inputEl = $state(null);

  let filtered = $derived(
    edited ? positions.filter((p) => String(p).startsWith(query)) : positions
  );
  let display = $derived(edited ? query : value === null ? "" : String(value));
  let activePos = $derived(
    filtered.length ? filtered[Math.min(activeIndex, filtered.length - 1)] : null
  );
  let activeDesc = $derived(open && activePos !== null ? optionId(activePos) : undefined);

  function optionId(pos) {
    return `${listId}-opt-${pos}`;
  }

  $effect(() => {
    if (open && activePos !== null) {
      document.getElementById(optionId(activePos))?.scrollIntoView?.({ block: "nearest" });
    }
  });

  $effect(() => {
    // Untouched since focus: the committed value shows fully selected, so the
    // first keystroke overwrites it instead of appending.
    if (open && !edited && inputEl) inputEl.select?.();
  });

  function revert() {
    edited = false;
    query = "";
    open = false;
  }

  function commit(pos) {
    if (pos !== value) onCommit(pos);
    revert();
  }

  function onfocus() {
    edited = false;
    query = "";
    open = true;
    activeIndex = 0;
  }

  function oninput(e) {
    query = e.target.value.replace(/\D/g, "");
    edited = true;
    open = true;
    activeIndex = 0;
  }

  function onblur() {
    // Only an edited, non-empty query commits a unique match — deleting back to
    // empty must never place a position on blur.
    if (edited && query !== "" && filtered.length === 1) {
      commit(filtered[0]);
      return;
    }
    revert();
  }

  function onkeydown(e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        open = true;
        return;
      }
      if (filtered.length) {
        const dir = e.key === "ArrowDown" ? 1 : -1;
        activeIndex = (activeIndex + dir + filtered.length) % filtered.length;
      }
    } else if (e.key === "Enter") {
      // Enter acts only on an edited picker — a stray Enter on untouched focus
      // never places a position (native-select parity).
      if (edited && open && activePos !== null) {
        e.preventDefault();
        commit(activePos);
      }
    } else if (e.key === "Escape" && open) {
      revert();
    }
  }

  function pickOption(e, pos) {
    // mousedown + preventDefault: the input keeps focus, so blur can't race the pick
    e.preventDefault();
    commit(pos);
  }

  function clearPosition(e) {
    // Same single-dispatch contract as the old select's empty option; the input
    // never blur-commits first because the default mousedown is prevented.
    e.preventDefault();
    if (value !== null) onCommit(null);
    revert();
    inputEl?.blur();
  }
</script>

<div class="relative inline-flex items-center">
  <input
    role="combobox"
    aria-expanded={open}
    aria-controls={listId}
    aria-activedescendant={activeDesc}
    aria-label={label}
    autocomplete="off"
    inputmode="numeric"
    placeholder="Position"
    disabled={disabled}
    bind:this={inputEl}
    class="border border-gray-300 rounded px-2 py-1 w-20 text-sm focus:outline-none focus:border-red-500 disabled:opacity-50"
    value={display}
    onfocus={onfocus}
    oninput={oninput}
    onblur={onblur}
    onkeydown={onkeydown}
  />
  {#if value !== null && !disabled}
    <button
      type="button"
      aria-label={`Clear ${label}`}
      class="clear-btn text-gray-400 hover:text-red-500 leading-none"
      onmousedown={clearPosition}
    >&times;</button>
  {/if}
  <ul
    id={listId}
    role="listbox"
    hidden={!open}
    class="absolute z-10 top-full left-0 mt-1 min-w-full max-h-56 overflow-y-auto bg-white border border-gray-300 rounded shadow-lg"
  >
    {#each filtered as pos, i (pos)}
      <li
        id={optionId(pos)}
        role="option"
        aria-selected={pos === value}
        class="position-option px-2 py-1 text-sm cursor-pointer hover:bg-gray-100 whitespace-nowrap"
        class:highlighted={pos === activePos}
        onmousedown={(e) => pickOption(e, pos)}
      >{pos}</li>
    {/each}
    {#if edited && filtered.length === 0}
      <li class="px-2 py-1 text-sm text-gray-400 whitespace-nowrap">No match</li>
    {/if}
  </ul>
</div>

<style>
  .position-option {
    min-block-size: 25px;
  }
  .clear-btn {
    min-inline-size: 24px;
    min-block-size: 24px;
    padding: 0 0.25rem;
  }
  .position-option.highlighted {
    background-color: #f3f4f6; /* gray-100 — kept for High Contrast fallbacks */
    outline: 1px solid #ef4444; /* red-500, outline-based like the input focus ring */
    outline-offset: -1px;
  }
  /* Coarse pointers get the 48px targets without disturbing the desktop card row */
  @media (pointer: coarse) {
    .position-option {
      padding-block: 14px;
      min-block-size: 48px;
    }
    .clear-btn {
      min-inline-size: 48px;
      min-block-size: 48px;
    }
  }
</style>

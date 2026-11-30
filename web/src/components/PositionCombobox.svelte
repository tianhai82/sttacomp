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

  let filtered = $derived(
    edited ? positions.filter((p) => String(p).startsWith(query)) : positions
  );
  let display = $derived(edited ? query : value === null ? "" : String(value));
  let activePos = $derived(
    filtered.length ? filtered[Math.min(activeIndex, filtered.length - 1)] : null
  );
  let activeDesc = $derived(
    open && activePos !== null ? `${listId}-opt-${activePos}` : undefined
  );

  $effect(() => {
    // Keep the highlight inside the list when the pool shrinks externally.
    if (activeIndex >= filtered.length) activeIndex = Math.max(filtered.length - 1, 0);
  });

  $effect(() => {
    if (open && activePos !== null) {
      document.getElementById(`${listId}-opt-${activePos}`)?.scrollIntoView?.({ block: "nearest" });
    }
  });

  function commit(pos) {
    if (pos !== value) onCommit(pos);
    edited = false;
    query = "";
    open = false;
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
    if (edited && filtered.length === 1) {
      commit(filtered[0]);
      return;
    }
    edited = false;
    query = "";
    open = false;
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
      // Enter always commits the highlighted match; with no matches it does nothing.
      if (open && activePos !== null) {
        e.preventDefault();
        commit(activePos);
      }
    } else if (e.key === "Escape" && open) {
      edited = false;
      query = "";
      open = false;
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
    edited = false;
    query = "";
    open = false;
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
    class="absolute z-10 top-full left-0 mt-1 max-h-56 overflow-y-auto bg-white border border-gray-300 rounded shadow-lg"
  >
    {#each filtered as pos, i (pos)}
      <li
        id={`${listId}-opt-${pos}`}
        role="option"
        aria-selected={pos === value}
        class="position-option px-2 py-1 text-sm cursor-pointer hover:bg-gray-100 whitespace-nowrap"
        class:hl={i === Math.min(activeIndex, filtered.length - 1)}
        onmousedown={(e) => pickOption(e, pos)}
      >{pos}</li>
    {/each}
    {#if edited && filtered.length === 0}
      <li class="px-2 py-1 text-sm text-gray-400">No match</li>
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
  .position-option.hl {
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

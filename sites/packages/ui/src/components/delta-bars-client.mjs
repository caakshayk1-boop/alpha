/** The DeltaBars switch (DESIGN.md §8.5): every window is already rendered; this only chooses
 *  which one stands. Delegated at the document with the family's global guard, so the one
 *  script serves every DeltaBars on the page and survives the router's page swaps. Switching
 *  is instant — no fetch, no recompute, no animation (§5: a control the reader drives earns
 *  no entrance). */

if (typeof document !== 'undefined' && !globalThis.__deltaBarsBound) {
  globalThis.__deltaBarsBound = true;
  document.addEventListener('click', (e) => {
    const btn = e.target?.closest?.('[data-db-btn]');
    if (!btn) return;
    const root = btn.closest('[data-delta-bars]');
    if (!root) return;
    root.querySelectorAll('[data-db-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    root.querySelectorAll('[data-db-panel]').forEach((p) => { p.hidden = p.dataset.dbPanel !== btn.dataset.dbBtn; });
  });
}

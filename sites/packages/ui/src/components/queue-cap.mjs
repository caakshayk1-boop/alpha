/** Queue group cap for phone widths (mobile app-view layer, 6 Dec 2026): a long queue group shows
 *  its first six items with a "Show all N" button; the rest are one tap away. The cap exists only
 *  where this script has run — it stamps data-qcap on each group that carries a [data-q-more]
 *  button, and the CSS hides items (and shows the button) only under that stamp and only at phone
 *  widths, so a no-JS phone and every desktop keep the full list. Re-entry guarded for page swaps. */
export function initQueueCaps(scope = document) {
  for (const btn of scope.querySelectorAll('[data-q-more]:not([data-qcap-ready])')) {
    const group = btn.closest('.q-group');
    if (!group) continue;
    group.dataset.qcap = '';
    btn.dataset.qcapReady = '';
    const label = btn.textContent;
    btn.addEventListener('click', () => {
      const open = group.hasAttribute('data-q-open');
      if (open) { group.removeAttribute('data-q-open'); btn.setAttribute('aria-expanded', 'false'); btn.textContent = label; }
      else { group.dataset.qOpen = ''; btn.setAttribute('aria-expanded', 'true'); btn.textContent = 'Show fewer'; }
    });
  }
}

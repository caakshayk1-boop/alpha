/** The client half of the FreshnessBadge: repaint a badge already in the DOM (server-rendered by
 *  FreshnessBadge.astro, or built by a surface's own script) from a fresh badgeOf() judgement, and
 *  work the disclosure the badge button carries. Repainting changes only the state attribute and
 *  the stamp text — the dot and colours are CSS. The disclosure is a plain toggle: click opens or
 *  closes, Escape closes and returns focus to the badge. Binding is delegated and idempotent, so
 *  however many bundles include this module, the handlers exist once. */
export function paintBadge(container, badge) {
  if (!container || !badge) return;
  const el = container.matches?.('[data-freshness-badge]') ? container : container.querySelector('[data-freshness-badge]');
  if (!el) return;
  el.dataset.badge = badge.kind;
  const text = el.querySelector('[data-badge-text]');
  if (text) { if (text.textContent !== badge.text) text.textContent = badge.text; }
  else if (el.textContent !== badge.text) el.textContent = badge.text;
}

function detailFor(button) {
  const wrap = button.closest('[data-freshness-badge-wrap]');
  return wrap ? wrap.querySelector('[data-badge-detail]') : null;
}
function setOpen(button, open) {
  const detail = detailFor(button);
  if (!detail) return;
  detail.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
}

if (typeof document !== 'undefined' && !globalThis.__freshnessBadgeBound) {
  globalThis.__freshnessBadgeBound = true;
  document.addEventListener('click', e => {
    const button = e.target?.closest?.('button[data-freshness-badge]');
    if (button) setOpen(button, button.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const button = e.target?.closest?.('[data-freshness-badge-wrap]')?.querySelector('button[data-freshness-badge]');
    if (button && button.getAttribute('aria-expanded') === 'true') { setOpen(button, false); button.focus(); }
  });
}

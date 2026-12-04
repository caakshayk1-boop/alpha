/* The Book's two readings — the table, or one position at a time — are one page with two panels; this switch
   only changes which is visible. The choice is kept on this device. A #pos-SYMBOL address (the old Terminal's
   anchors, which now land here) opens the layered reading with that position unfolded. */
const KEY = 'tripwire:bookview';
const panels = [...document.querySelectorAll<HTMLElement>('[data-book-panel]')];
const buttons = [...document.querySelectorAll<HTMLElement>('[data-book-view]')];
if (panels.length) {
  const show = (view: string, focusHash = false) => {
    for (const p of panels) p.hidden = p.dataset.bookPanel !== view;
    for (const b of buttons) if (b.hasAttribute('data-book-view-toggle')) b.setAttribute('aria-pressed', String(b.dataset.bookView === view));
    try { localStorage.setItem(KEY, view); } catch { /* private mode: the switch still works for this visit */ }
    if (focusHash && view === 'layers' && location.hash.startsWith('#pos-')) {
      const el = document.getElementById(location.hash.slice(1));
      if (el instanceof HTMLDetailsElement) { el.open = true; el.scrollIntoView({ block: 'start' }); }
    }
  };
  for (const b of buttons) b.addEventListener('click', () => show(b.dataset.bookView ?? 'table', true));
  let initial = 'table';
  try { initial = localStorage.getItem(KEY) ?? 'table'; } catch { /* keep the default */ }
  if (location.hash.startsWith('#pos-')) initial = 'layers';
  show(initial === 'layers' ? 'layers' : 'table', true);
}

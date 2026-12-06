/* The Book's two readings — the table, or one position at a time — are one page with two panels; this switch
   only changes which is visible. The choice is kept on this device. A #pos-SYMBOL address (the old Terminal's
   anchors, which now land here) opens the layered reading with that position unfolded.
   Navigation-aware (Wave 4): the init also runs on astro:page-load; a button already bound carries a mark in
   the WeakSet and is never bound twice, so a repeat pass on one document only re-applies the saved reading. */
import { saveVerified } from '@askakshay/ui/storage';

const KEY = 'tripwire:bookview';
const boundButtons = new WeakSet<HTMLElement>();

function init() {
  const panels = [...document.querySelectorAll<HTMLElement>('[data-book-panel]')];
  const buttons = [...document.querySelectorAll<HTMLElement>('[data-book-view]')];
  if (!panels.length) return;
  const show = (view: string, focusHash = false, persist = false) => {
    for (const p of panels) p.hidden = p.dataset.bookPanel !== view;
    for (const b of buttons) if (b.hasAttribute('data-book-view-toggle')) b.setAttribute('aria-pressed', String(b.dataset.bookView === view));
    /* Only a reading the reader actually chose is saved. The opening reading — a stored choice, a
       #pos- address, or the phone default below — is applied, never written: writing it would
       manufacture a "stored choice" no one made, and that choice would then win on every later
       visit at any width (a first phone visit quietly locked the table away on desktop widths). */
    if (persist) saveVerified(KEY, view); /* a verified save; private mode: the switch still works for this visit */
    if (focusHash && view === 'layers' && location.hash.startsWith('#pos-')) {
      const el = document.getElementById(location.hash.slice(1));
      if (el instanceof HTMLDetailsElement) { el.open = true; el.scrollIntoView({ block: 'start' }); }
    }
  };
  for (const b of buttons) {
    if (boundButtons.has(b)) continue;
    boundButtons.add(b);
    b.addEventListener('click', () => show(b.dataset.bookView ?? 'table', true, true));
  }
  let initial = 'table';
  let stored: string | null = null;
  try { stored = localStorage.getItem(KEY); initial = stored ?? 'table'; } catch { /* keep the default */ }
  /* Mobile fix (6 Dec 2026): with no saved choice, a phone opens on the layered reading — one
     position at a time — instead of the wide table; the table is one tap away on the same switch,
     and any choice the reader has actually made (stored, either way) still wins. */
  if (stored == null && window.matchMedia('(max-width: 760px)').matches) initial = 'layers';
  if (location.hash.startsWith('#pos-')) initial = 'layers';
  show(initial === 'layers' ? 'layers' : 'table', true);
}
init();
document.addEventListener('astro:page-load', init);

/* The four screens on a phone: one screen at a time (mobile fix, 6 Dec 2026). The contents row
   becomes the tab row at phone widths, and only while this script runs — wider screens, and any
   phone without it, keep every screen stacked in full, exactly as built. A #screen-id address
   (the home wall and the command palette link here) opens that screen; the Not taken and Every
   run links hand the page back to the whole stack. Nothing is removed: the other screens are
   one tap away, and printing or widening the window restores all four. */
const mq = window.matchMedia('(max-width: 760px)');
const bound = new WeakSet<HTMLElement>();

function panels(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[data-scr-panel]')];
}

function activate(id: string | null) {
  for (const p of panels()) p.hidden = mq.matches && id != null && p.dataset.scrPanel !== id;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-scr-tab]')) {
    if (id != null && a.dataset.scrTab === id) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}

function fromHash() {
  const id = location.hash.replace('#', '');
  if (panels().some((p) => p.dataset.scrPanel === id)) activate(id);
  /* An address for somewhere else on the page (Not taken, Every run) hands back the full stack;
     no address at all opens a phone on the first screen's tab — one screen per tab is the phone's
     reading of this page — while wider screens always keep the full stack. */
  else if (id) activate(null);
  else activate(mq.matches ? (panels()[0]?.dataset.scrPanel ?? null) : null);
}

function init() {
  for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-scr-tab]')) {
    if (bound.has(a)) continue;
    bound.add(a);
    a.addEventListener('click', (e) => {
      if (!mq.matches) return;
      e.preventDefault();
      activate(a.dataset.scrTab ?? null);
      history.replaceState(null, '', `#${a.dataset.scrTab}`);
      panels().find((p) => p.dataset.scrPanel === a.dataset.scrTab)?.scrollIntoView({ block: 'start' });
    });
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.toc a:not([data-scr-tab])')) {
    if (bound.has(a)) continue;
    bound.add(a);
    a.addEventListener('click', () => { if (mq.matches) activate(null); });
  }
  fromHash();
}

init();
document.addEventListener('astro:page-load', init);
window.addEventListener('hashchange', fromHash);
mq.addEventListener?.('change', fromHash);

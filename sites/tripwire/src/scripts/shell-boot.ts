/* The shell's boot, navigation-aware (Wave 4, 4 Dec 2026). The ClientRouter swaps pages without a full
   load, so the shell's one-shot scripts — written for a document that never changed — would bind only the
   first page a visitor lands on. This module is the shell's single client entry: it runs once per session
   (registering the worker and the offline state, which live on window/document and survive swaps) and then
   re-initialises everything the swapped-in page needs on astro:page-load:
     · delayed-quote attachment for the new page's figures (a no-op on pages without quote elements);
     · the command palette and the Book's position table — both shared inits are re-entry-guarded, so a
       repeat call on an already-live widget is a no-op;
     · the header nav's sliding indicator, overflow fade and focus reveal — the header's own script ran for
       the first document only, so its three small jobs are repeated here for each new header;
     · the scroll-progress button and the terminal toggle — bound by their own scripts on the first page;
       after a swap the fresh elements are bound here instead (tracked by the swap flag, never twice);
     · the bottom tab bar's sliding pill: created in the fresh nav, started at the previous tab's position
       and eased to the new one, so the indicator travels instead of jumping;
     · the theme-colour correction: the terminal-theme head script names the family's dark ground (#0A0E16)
       when it renders light mode, which is wrong on paper — while the site is in its light design the meta
       is the paper token's #FFFFFF.
   Motion respects prefers-reduced-motion throughout: the pill is placed, never slid. */
import { initAppShell } from '@askakshay/ui/app-shell';
import { saveVerified } from '@askakshay/ui/storage';
import { attachTradeQuotes } from '@askakshay/ui/trade-quotes';
import { initPalettes } from '@askakshay/ui/components/command-palette.mjs';
import { initPositionTables } from '@askakshay/ui/components/position-table.mjs';
import { initCardTables } from '@askakshay/ui/components/card-table.mjs';
import { initQueueCaps } from '@askakshay/ui/components/queue-cap.mjs';
import { connectScrollProgress } from '@askakshay/ui/components/scroll-progress.mjs';

initAppShell();

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let swapped = false;
document.addEventListener('astro:after-swap', () => { swapped = true; });

/* The command palette is transplanted, not re-initialised: its init binds a window-level ⌘K handler whose
   closure holds its dialog, so a dialog left behind by a swap would leave a handler pointing at a detached
   element (showModal on a node outside the document throws). Moving the live button + dialog pair into the
   incoming document before the swap keeps exactly one palette, with its bindings, for the whole session;
   initPalettes() on page-load then finds it already ready and does nothing. */
document.addEventListener('astro:before-swap', (event) => {
  const to = (event as unknown as { newDocument?: Document }).newDocument;
  if (!to) return;
  const pairs: [string, string][] = [
    ['[data-palette]', '[data-palette]'],
    ['[data-palette-open]', '[data-palette-open]'],
  ];
  for (const [oldSel, newSel] of pairs) {
    const live = document.querySelector(oldSel);
    const incoming = to.querySelector(newSel);
    if (live && incoming && live !== incoming) incoming.replaceWith(live);
  }
});

/* ── the header nav: indicator placement, overflow mark, focus reveal (the header script's three jobs) ── */
function placeNavIndicator() {
  for (const nav of document.querySelectorAll<HTMLElement>('[data-shared-nav]')) {
    const ind = nav.querySelector<HTMLElement>('.nav-ind');
    const current = nav.querySelector<HTMLElement>('a[aria-current]');
    if (ind && current) {
      ind.style.width = `${current.offsetWidth}px`;
      ind.style.transform = `translateX(${current.offsetLeft}px)`;
      ind.dataset.on = '';
    }
    nav.toggleAttribute('data-overflow', nav.scrollWidth > nav.clientWidth + 1);
    if (!nav.dataset.twBoot) {
      nav.dataset.twBoot = '';
      nav.addEventListener('focusin', (e) => {
        const link = e.target;
        if (!(link instanceof HTMLAnchorElement) || nav.scrollWidth <= nav.clientWidth) return;
        const outer = nav.getBoundingClientRect(), box = link.getBoundingClientRect();
        if (box.left < outer.left) nav.scrollLeft += box.left - outer.left;
        else if (box.right > outer.right) nav.scrollLeft += Math.ceil(box.right - outer.right);
      });
    }
  }
}

/* ── the bottom tab bar's sliding pill ── */
let pillFrom: { x: number; w: number } | null = null;
function placeTabPill() {
  const nav = document.querySelector<HTMLElement>('.tabbar-m');
  const current = nav?.querySelector<HTMLElement>('a[aria-current]');
  if (!nav || !current) { pillFrom = null; return; }
  let pill = nav.querySelector<HTMLElement>('.tab-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'tab-pill';
    pill.setAttribute('aria-hidden', 'true');
    nav.prepend(pill);
  }
  nav.dataset.pill = '';
  const x = current.offsetLeft, w = current.offsetWidth;
  const from = pillFrom;
  pillFrom = { x, w };
  if (from && !reduced() && (from.x !== x || from.w !== w)) {
    pill.style.transition = 'none';
    pill.style.transform = `translateX(${from.x}px)`;
    pill.style.width = `${from.w}px`;
    pill.style.opacity = '1';
    void pill.offsetWidth;
    pill.style.transition = '';
  }
  pill.style.transform = `translateX(${x}px)`;
  pill.style.width = `${w}px`;
  pill.style.opacity = '1';
}

/* ── the terminal toggle: after a swap the fresh button is hidden and unbound; the head script's render
      contract (the askakshay:terminal:v1 key, data-theme on <html>) is kept, with paper's theme colour. ── */
const TERM_KEY = 'askakshay:terminal:v1';
function renderTerminal() {
  const root = document.documentElement;
  const terminal = root.dataset.theme === 'terminal';
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', terminal ? '#0D0D11' : '#FFFFFF');
  const toggle = document.querySelector<HTMLElement>('[data-terminal-toggle]');
  toggle?.setAttribute('aria-pressed', String(terminal));
}
function bindTerminalToggle() {
  const toggle = document.querySelector<HTMLButtonElement>('[data-terminal-toggle]');
  if (!toggle) return;
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'terminal' ? 'light' : 'terminal';
    if (next === 'terminal') root.dataset.theme = 'terminal'; else delete root.dataset.theme;
    saveVerified(TERM_KEY, next); /* a verified save; no storage: the choice lasts this page */
    renderTerminal();
  });
  renderTerminal();
}

/* ── per-page initialisation ── */
function initShell() {
  attachTradeQuotes('tripwire');
  initPalettes();
  initPositionTables();
  initCardTables();
  initQueueCaps();
  placeNavIndicator();
  placeTabPill();
  if (document.fonts?.ready) void document.fonts.ready.then(() => { placeNavIndicator(); placeTabPill(); });
  if (swapped) {
    swapped = false;
    const btn = document.querySelector<HTMLElement>('[data-scroll-progress]');
    if (btn) connectScrollProgress(btn);
    bindTerminalToggle();
  } else {
    /* First document: the toggle was bound by its own script, but its light-mode theme colour names the
       dark ground — correct the meta to paper. */
    renderTerminal();
  }
}
document.addEventListener('astro:page-load', initShell);
window.addEventListener('resize', () => { placeNavIndicator(); placeTabPill(); }, { passive: true });

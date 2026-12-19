/* Router bridge for the ClientRouter shell (Wave 4). Module scripts execute once per session under the
   router, so every piece of page JS that binds to swapped DOM is (re-)initialised here on astro:page-load:
   the chrome's current-section marks and nav indicator, the command palette, the scroll-progress button,
   the header's overflow fade, and Rulebook's own per-page verdict scripts (ledger pill, data status,
   old-anchor moves — the same logic their page scripts run on a full load, kept idempotent).
   The Gate and the Plan are excluded from router navigation: they are stateful browser apps (React roots,
   localStorage books), so links to them are tagged data-astro-reload and always take a full page load. */
import { initPalettes } from '@askakshay/ui/components/command-palette.mjs';
import { initCardTables } from '@askakshay/ui/components/card-table.mjs';
import { connectScrollProgress } from '@askakshay/ui/components/scroll-progress.mjs';
import { initTabPill } from '@askakshay/ui/components/tab-pill.mjs';
import { verdictOf, verdictWord } from '@rb/datastatus.ts';
import { tabOf, TAB_HREF } from '../app/nav.ts';

const NAV_FOR = (p: string): string | null =>
  p === '/calls/' || p.startsWith('/call/') ? '/calls/'
  : p === '/screens/' ? '/screens/'
  : p === '/record/' ? '/record/'
  : p === '/practice/' || p === '/gate/' || p === '/plan/' ? '/practice/'
  : null;
/* The tab bar carries the home's tabs (app/nav.ts, 9 Dec 2026); a page lights the tab it belongs to. */
/* The not-found page is served at whatever address was asked for, so it lights no tab (19 Dec 2026). */
const TAB_FOR = (p: string): string | null => {
  if (document.documentElement.hasAttribute('data-not-found')) return null;
  const t = tabOf(p); return t ? TAB_HREF(t) : null;
};
const OLD_ANCHORS: Record<string, string> = { '#screens': '/screens/', '#tab-screens': '/screens/', '#record': '/record/', '#tab-record': '/record/', '#run-history': '/screens/#runs' };

function refreshChrome() {
  const path = location.pathname;
  const navHref = NAV_FOR(path);
  for (const nav of document.querySelectorAll<HTMLElement>('[data-shared-nav]')) {
    let current: HTMLElement | null = null;
    for (const a of nav.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      if (a.getAttribute('href') === navHref) { a.setAttribute('aria-current', 'page'); current = a; }
      else a.removeAttribute('aria-current');
    }
    const ind = nav.querySelector<HTMLElement>('.nav-ind');
    if (ind) {
      if (current) {
        ind.style.width = `${current.offsetWidth}px`;
        ind.style.transform = `translateX(${current.offsetLeft}px)`;
        ind.dataset.on = '';
      } else delete ind.dataset.on;
    }
    nav.toggleAttribute('data-overflow', nav.scrollWidth > nav.clientWidth + 1);
  }
  const tabHref = TAB_FOR(path);
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.tabbar-m a[href]')) {
    if (a.getAttribute('href') === tabHref) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="/gate/"], a[href^="/plan/"]')) {
    a.setAttribute('data-astro-reload', '');
  }
}

function refreshPageScripts() {
  // The home ledger pill: apply the session verdict (downgrade only), as scripts/ledger-pill.ts does.
  const host = document.querySelector<HTMLElement>('[data-ledger-asof]');
  const pill = host?.querySelector<HTMLElement>('.pill');
  const asOf = host?.dataset.ledgerAsof;
  if (host && pill && asOf && pill.dataset.fresh === 'fresh') {
    const v = verdictOf(asOf, Date.now(), 'daily');
    if (v.state === 'behind') {
      pill.dataset.fresh = 'stale';
      for (const node of pill.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
          node.textContent = node.textContent.replace(/^\s*\S+/, 'Stale');
          break;
        }
      }
    }
  }
  // Data status rows: verdicts in the visitor's own browser, as scripts/status.ts does.
  const now = Date.now();
  for (const row of document.querySelectorAll<HTMLElement>('[data-status-row]')) {
    const v = verdictOf(row.dataset.asof, now, row.dataset.cadence === 'weekly' ? 'weekly' : 'daily');
    const cell = row.querySelector<HTMLElement>('[data-state]'); if (!cell) continue;
    cell.textContent = verdictWord(v); row.dataset.state = v.state;
  }
  const note = document.querySelector<HTMLElement>('[data-status-note]'); if (note) note.hidden = true;
  // Old Entries anchors keep working on the Calls page, as scripts/hash-moves.ts does.
  if (location.pathname === '/calls/' && OLD_ANCHORS[location.hash]) location.replace(OLD_ANCHORS[location.hash]);
}

function onPageLoad() {
  refreshChrome();
  refreshPageScripts();
  initCardTables();
  initPalettes(document);
  connectScrollProgress(document.querySelector('[data-scroll-progress]'));
}
document.addEventListener('astro:page-load', onPageLoad);
/* The tab bar's sliding pill (the shared module; Tripwire shipped the behaviour first in its
   shell boot): registered once here, it places and glides the pill on every page load. */
initTabPill();
window.addEventListener('resize', refreshChrome, { passive: true });
document.addEventListener('focusin', (e) => {
  const link = e.target;
  if (!(link instanceof HTMLAnchorElement)) return;
  const nav = link.closest<HTMLElement>('[data-shared-nav]');
  if (!nav || nav.scrollWidth <= nav.clientWidth) return;
  const outer = nav.getBoundingClientRect(), cur = link.getBoundingClientRect();
  if (cur.left < outer.left) nav.scrollLeft += cur.left - outer.left;
  else if (cur.right > outer.right) nav.scrollLeft += Math.ceil(cur.right - outer.right);
});

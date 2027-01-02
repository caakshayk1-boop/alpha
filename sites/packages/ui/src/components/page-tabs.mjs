/* In-page tabs for phones (PageTabs.astro). The open tab is kept in the address (#tab-book), so Back, a shared link and a
   link to any heading inside a closed tab all land in the right place. */
const PHONE = '(max-width: 760px)';

/** The tab that holds an element: the element itself, a marked ancestor, or none. */
export const tabOf = (el) => el?.closest?.('[data-ptab]')?.dataset.ptab ?? null;
/** The tab an address asks for: "#tab-x" names one, any other anchor means the tab it sits in. */
export function tabFromHash(hash, ids, find) {
  let id = '';
  try { id = decodeURIComponent((hash || '').replace(/^#/, '')); } catch { return null; }
  if (!id) return null;
  const named = id.startsWith('tab-') ? id.slice(4) : tabOf(find(id));
  return ids.includes(named) ? named : null;
}

const scroller = () => document.querySelector('.app > .stage');
function fit(nav) {
  const stage = scroller(), head = document.querySelector('.app-top');
  const box = stage && /auto|scroll/.test(getComputedStyle(stage).overflowY) ? stage : null;
  nav.style.setProperty('--ptabs-top', head && /sticky|fixed/.test(getComputedStyle(head).position) ? `${Math.round(head.offsetHeight)}px` : '0px');
  return box;
}
function ink(nav) {
  const on = nav.querySelector('[aria-pressed="true"]'), line = nav.querySelector('.ptabs-ink'), row = nav.querySelector('.ptabs-in');
  if (!on || !line || !on.offsetWidth) return;
  line.style.transform = `translateX(${on.offsetLeft + 12}px) scaleX(${Math.max(1, on.offsetWidth - 24)})`;
  const left = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  row.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function show(nav, id, { from = null, keep = false } = {}) {
  const ids = [...nav.querySelectorAll('[data-ptab-go]')].map((b) => b.dataset.ptabGo);
  if (!ids.includes(id)) return;
  const was = nav.dataset.ptabs, moved = was !== id;
  nav.dataset.ptabs = id;
  for (const b of nav.querySelectorAll('[data-ptab-go]')) b.setAttribute('aria-pressed', String(b.dataset.ptabGo === id));
  const way = ids.indexOf(id) >= ids.indexOf(was) ? 1 : -1;
  for (const el of document.querySelectorAll('main [data-ptab]')) {
    const on = el.dataset.ptab === id;
    el.toggleAttribute('data-ptab-off', !on);
    /* a wrapper draws no box of its own, so its children carry the entrance */
    for (const part of el.classList.contains('ptab') ? el.children : [el]) {
      part.classList.remove('ptab-in');
      if (on && from && moved) { part.style.setProperty('--ptab-from', String(way)); void part.offsetWidth; part.classList.add('ptab-in'); }
    }
  }
  ink(nav);
  if (!moved) return;
  document.dispatchEvent(new CustomEvent('ptab:shown', { detail: id }));
  /* charts and tables that measured themselves while hidden measure again */
  window.dispatchEvent(new Event('resize'));
  if (from && !keep) {
    const box = fit(nav), top = box ? box.scrollTop : scrollY;
    const head = Number.parseFloat(nav.style.getPropertyValue('--ptabs-top')) || 0, want = anchorTop(nav, box) - head;
    if (top > want) (box ?? window).scrollTo({ top: Math.max(0, want), behavior: 'auto' });
    try { history.replaceState(history.state, '', `${location.pathname}${location.search}#tab-${id}`); } catch { /* the tab still opens */ }
  }
}
/* where the bar sits in the page when it is not stuck: just under whatever comes before it */
function anchorTop(nav, box) {
  const prev = nav.previousElementSibling, base = box ? box.getBoundingClientRect().top - box.scrollTop : -scrollY;
  const edge = prev ? prev.getBoundingClientRect().bottom : nav.parentElement.getBoundingClientRect().top;
  return edge - base;
}

let bound = false;
export function initPageTabs() {
  const run = () => {
    const nav = document.querySelector('.ptabs');
    if (!nav) return;
    fit(nav);
    const ids = [...nav.querySelectorAll('[data-ptab-go]')].map((b) => b.dataset.ptabGo), find = (id) => document.getElementById(id);
    show(nav, tabFromHash(location.hash, ids, find) ?? nav.dataset.ptabs);
    const target = location.hash && !location.hash.startsWith('#tab-') ? find(location.hash.slice(1)) : null;
    if (target && matchMedia(PHONE).matches && tabOf(target)) requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
  };
  if (!bound) {
    bound = true;
    document.addEventListener('click', (e) => {
      const nav = document.querySelector('.ptabs'); if (!nav) return;
      const go = e.target.closest?.('[data-ptab-go]');
      if (go) return show(nav, go.dataset.ptabGo, { from: go });
      const link = e.target.closest?.('a[href*="#"]');
      if (!link || link.pathname !== location.pathname) return;
      const ids = [...nav.querySelectorAll('[data-ptab-go]')].map((b) => b.dataset.ptabGo), id = tabFromHash(link.hash, ids, (x) => document.getElementById(x));
      if (id) show(nav, id, { from: link, keep: !link.hash.startsWith('#tab-') });
    }, true);
    window.addEventListener('hashchange', run);
    window.addEventListener('resize', () => { const nav = document.querySelector('.ptabs'); if (nav) { fit(nav); ink(nav); } }, { passive: true });
    document.addEventListener('astro:page-load', run);
  }
  run();
}

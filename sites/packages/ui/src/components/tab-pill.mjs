/* The mobile tab bar's sliding pill — the family's one tab indicator motion (DESIGN.md §5,
 * meaning 3: the user moved). Tripwire shipped it first inside its shell boot (Wave 4); this is
 * the same logic lifted into the shared package so Alpha and Rulebook glide identically: on each
 * page the pill is created in the fresh nav, started at the previous tab's position and eased to
 * the new one, so the indicator travels instead of jumping. Under prefers-reduced-motion the pill
 * is placed, never slid. The styles live in base.css (.tab-pill); a nav without a current tab
 * simply never grows a pill. */
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let pillFrom = null;

export function placeTabPill() {
  const nav = document.querySelector('.tabbar-m');
  const current = nav?.querySelector('a[aria-current]');
  if (!nav || !current) { pillFrom = null; return; }
  let pill = nav.querySelector('.tab-pill');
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

/* Register once per session (module scripts run once under the ClientRouter): place the pill on
 * every page load, keep it placed across resizes, and re-place when the webfonts land (tab labels
 * can widen when the real face arrives). */
export function initTabPill() {
  document.addEventListener('astro:page-load', () => {
    placeTabPill();
    if (document.fonts?.ready) void document.fonts.ready.then(() => placeTabPill());
  });
  window.addEventListener('resize', () => placeTabPill(), { passive: true });
  placeTabPill();
}

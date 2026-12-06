/* The rename ribbon's dismiss button (mobile fix, 6 Dec 2026): the "formerly called Locked Free"
   note is a one-time orientation, not furniture. Until it is dismissed it carries a plain "Got it"
   button; dismissing writes the flag the pre-paint boot script reads (scripts/ribbon-boot.js) and
   stamps the document so the note steps aside at once. The ledger-close state beside it is the
   site's status strip and is never touched. Re-run on every router page load: the ribbon is
   re-rendered with the swapped document, and the guard keeps one button only. */
const KEY = 'rulebook:ribbon-dismissed';

function initRibbon() {
  if (document.documentElement.dataset.ribbon === 'off') return;
  const wrap = document.querySelector<HTMLElement>('.site-ribbon .wrap');
  const note = wrap?.querySelector<HTMLElement>(':scope > span');
  if (!wrap || !note || wrap.querySelector('[data-ribbon-dismiss]')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'fb-dismiss';
  btn.dataset.ribbonDismiss = '';
  btn.textContent = 'Got it';
  btn.setAttribute('aria-label', 'Got it, dismiss the note that Rulebook was formerly called Locked Free');
  btn.addEventListener('click', () => {
    try { window.localStorage.setItem(KEY, '1'); } catch { /* the stamp below still applies for this visit */ }
    document.documentElement.dataset.ribbon = 'off';
    btn.remove();
  });
  wrap.append(btn);
}

initRibbon();
document.addEventListener('astro:page-load', initRibbon);

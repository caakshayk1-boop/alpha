/* The shell's one script. On every page (and after each in-app navigation): mark dated figures stale when they are behind,
   apply a preview ?state= to static screens, and register the offline worker once. No inline script (CSP). */
import { freshness } from '../lib/adapters/see.ts';
import app from '../../../../configs/app.json';

function forced(): string | null {
  if (app.flags.public) return null;
  const s = new URLSearchParams(location.search).get('state');
  return s && ['loading', 'empty', 'stale', 'error'].includes(s) ? s : null;
}
function mark() {
  const now = Date.now(), f = forced();
  for (const el of document.querySelectorAll<HTMLElement>('[data-fresh-cell]')) {
    const st = f === 'stale' ? 'stale' : freshness(el.dataset.asof || null, now).state;
    const stale = st === 'stale' || st === 'missing';
    el.classList.toggle('is-stale', stale);
    const stamp = el.querySelector<HTMLElement>('[data-stamp]'); if (stamp) stamp.hidden = !stale;
  }
  for (const el of document.querySelectorAll<HTMLElement>('.screen-st')) {
    const built = el.dataset.built || 'ok';
    let state = built;
    const fr = freshness(el.dataset.asof || null, now);
    if (built === 'ok' && el.dataset.asof && (fr.state === 'stale')) state = 'stale';
    if (f && el.querySelector(`[data-show~='${f}']`)) state = f;
    el.dataset.state = state;
    el.dataset.fresh = state === 'stale' ? 'stale' : fr.state;
    const lbl = el.querySelector<HTMLElement>('[data-stale-label]');
    if (lbl) lbl.textContent = f === 'stale' && fr.state !== 'stale' ? `${fr.label.replace(/ ·.*$/, '')} · shown here as stale for the preview` : fr.label;
  }
}
document.addEventListener('astro:page-load', mark);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});

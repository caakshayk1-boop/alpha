/* The shell's one script. On every page (and after each in-app navigation): mark dated figures stale when they are behind,
   apply a preview ?state= to static screens, and register the offline worker once. No inline script (CSP). */
import { freshness } from '../lib/adapters/see.ts';
import app from '../../../../configs/app.json';
import { allowed, viewEvent, errorEvent, type Event } from '../lib/telemetry.ts';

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
/* Private counts (lib/telemetry.ts): a screen view per page, and errors, sent without cookies. Off under Do Not Track or GPC. */
const build = () => document.querySelector<HTMLMetaElement>('meta[name="app-built"]')?.content ?? '';
const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
const on = allowed({ flag: !!(app.flags as { analytics?: boolean }).analytics, dnt: navigator.doNotTrack, gpc: nav.globalPrivacyControl });
let sentErrors = 0;
function send(e: Event) {
  if (!on || location.hostname === '127.0.0.1' || location.hostname === 'localhost') return;
  try { navigator.sendBeacon?.('/api/t', new Blob([JSON.stringify(e)], { type: 'text/plain' })); } catch { /* counts are best-effort */ }
}
const report = (m: string) => { if (sentErrors++ < 5) send(errorEvent(location.pathname, build(), m)); };
addEventListener('error', (e) => report(e.message || 'error'));
addEventListener('unhandledrejection', (e) => report(e.reason instanceof Error ? e.reason.message : 'unhandled rejection'));
document.addEventListener('astro:page-load', () => { mark(); send(viewEvent(location.pathname, build())); });
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});

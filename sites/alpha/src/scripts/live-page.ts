// Applies the live market to the static page (a file, not inline). Every element that carries a figure the live market can update says so:
//   [data-lp=SYM]  price (data-prefix, default ₹), glows once in its direction when it changes
//   [data-lc=SYM]  day change against the previous close, with up/down/flat
//   [data-live-stamp]  "Live 10:02 IST" while NSE is open, "Prices to 15:30 IST, 2 Dec" after; untouched when nothing is newer than the close
// Today also has [data-live-today]: breadth, the headline, sector medians and the movers, recomputed from the live quotes over the
// screen's universe once at least 60% of it is priced (fewer and the close stands). Figures that need statements stay at the close.
import { subscribeLive, istTime, type LiveState } from '../islands/live.ts';
const asOf = document.documentElement.dataset.asof ?? null;
const fmt = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sgn = (v: number, dp = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%`;
const tone = (el: Element, v: number) => { el.classList.remove('up', 'down', 'flat'); el.classList.add(v > 0 ? 'up' : v < 0 ? 'down' : 'flat'); };
const median = (a: number[]) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
let uni: [string, string, string, number | null][] | null = null;
async function universe() { if (uni) return uni; try { uni = (await (await fetch('/universe.json')).json()).rows; } catch { uni = []; } return uni!; }
function stampText(s: LiveState) {
  if (!s.at) return null;
  const d = new Date(s.at * 1000 + 5.5 * 3600e3);
  return s.open ? `Live ${istTime(s.at)}, delayed` : `Prices to ${istTime(s.at)}, ${d.getUTCDate()} ${d.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' })}`;
}
function li(sym: string, name: string, pct: number, k: string) {
  const li = document.createElement('li'); const a = document.createElement('a'); a.href = `/company/${sym.replace(/&/g, '_')}/`;
  const b = document.createElement('b'); b.textContent = sym; const sm = document.createElement('small'); sm.textContent = name; a.append(b, sm);
  const n = document.createElement('span'); n.className = `num ${k}`; n.textContent = sgn(pct, 1); li.append(a, n); return li;
}
async function apply(s: LiveState) {
  if (!s.fresh) return;
  for (const el of document.querySelectorAll<HTMLElement>('[data-lp]')) {
    const q = s.quotes.get(el.dataset.lp!); if (!q) continue;
    const txt = `${el.dataset.prefix ?? '₹'}${fmt(q.px)}`; if (el.textContent === txt) continue;
    const old = Number(el.dataset.v ?? NaN); el.textContent = txt; el.classList.add('glow');
    if (Number.isFinite(old) && old !== q.px) { el.dataset.dir = q.px > old ? 'up' : 'down'; window.setTimeout(() => { delete el.dataset.dir; }, 650); }
    el.dataset.v = String(q.px);
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-lc]')) {
    const q = s.quotes.get(el.dataset.lc!); if (!q) continue;
    el.textContent = `${el.dataset.arrow != null ? (q.pct > 0 ? '▲ ' : q.pct < 0 ? '▼ ' : '') : ''}${sgn(q.pct, Number(el.dataset.dp ?? 2))}`; tone(el, q.pct);
  }
  const st = stampText(s);
  if (st) {
    for (const el of document.querySelectorAll<HTMLElement>('[data-live-stamp]')) el.textContent = st;
    const fb = document.querySelector<HTMLElement>('.fbar .state [data-state-text]'); if (fb) fb.textContent = st;
    const pill = document.querySelector<HTMLElement>('.fbar .state'); if (pill && s.open) pill.dataset.live = '';
  }
  const today = document.querySelector<HTMLElement>('[data-live-today]'); if (!today) return;
  const rows = await universe(); const priced = rows.filter((r) => s.quotes.has(r[0])); if (!rows.length || priced.length < rows.length * 0.6) return;
  const ch = priced.map((r) => s.quotes.get(r[0])!.pct); const up = ch.filter((v) => v > 0).length, down = ch.filter((v) => v < 0).length, flat = ch.length - up - down;
  const set = (k: string, v: number) => document.querySelectorAll<HTMLElement>(`[data-live="${k}"]`).forEach((e) => { e.textContent = v.toLocaleString('en-IN'); });
  set('up', up); set('down', down); set('flat', flat); set('n', priced.length);
  for (const [k, v] of [['u', up], ['f', flat], ['d', down]] as const) { const bar = document.querySelector<HTMLElement>(`[data-live-bar="${k}"]`); if (bar) bar.style.width = `${((v / ch.length) * 100).toFixed(1)}%`; }
  const h1 = document.querySelector<HTMLElement>('[data-live-h1]');
  if (h1) { const rose = up >= down; h1.textContent = `${(rose ? up : down).toLocaleString('en-IN')} of ${priced.length.toLocaleString('en-IN')} companies are ${rose ? 'up' : 'down'} so far ${s.open ? 'today' : 'this session'}.`; }
  const by = new Map<string, number[]>(); for (const r of priced) (by.get(r[1]) ?? by.set(r[1], []).get(r[1])!).push(s.quotes.get(r[0])!.pct);
  for (const el of document.querySelectorAll<HTMLElement>('[data-live-sec]')) { const m = median(by.get(el.dataset.liveSec!) ?? []); if (m == null) continue; el.textContent = sgn(m); tone(el, m); }
  const big = priced.filter((r) => (r[3] ?? 0) >= 20000).map((r) => ({ sym: r[0], name: r[2].replace(/\s+(Ltd\.?|Limited)$/i, ''), pct: s.quotes.get(r[0])!.pct }));
  const lists: [string, typeof big][] = [['up', big.filter((x) => x.pct > 0).sort((a, b) => b.pct - a.pct)], ['down', big.filter((x) => x.pct < 0).sort((a, b) => a.pct - b.pct)]];
  for (const [k, list] of lists) { const ul = document.querySelector<HTMLElement>(`[data-live-movers="${k}"]`); if (!ul || !list.length) continue; ul.replaceChildren(...list.slice(0, 6).map((x) => li(x.sym, x.name, x.pct, k))); }
  today.dataset.liveOn = '';
}
subscribeLive(apply, asOf);

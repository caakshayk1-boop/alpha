import { subscribeLive, quoteStamp, phaseNote, type LiveState } from '../islands/live.ts';
import { glowPrice } from '@askakshay/ui/nse-quotes';
import type { UniverseRow } from '@askakshay/data';

const asOf = document.documentElement.dataset.asof ?? null;
const num = (n: number, dp = 0) => n.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const sgn = (v: number, dp = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%`;
const tone = (el: Element, v: number) => { el.classList.remove('up', 'down', 'flat'); el.classList.add(v > 0 ? 'up' : v < 0 ? 'down' : 'flat'); };
const median = (a: number[]) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const last = new WeakMap<HTMLElement, number>();
const staticState = new Map<HTMLElement, { children: Node[]; klass: string; style: string | null; label: string | null }>();
const touched = new Set<HTMLElement>();
for (const el of all('[data-lp], [data-lc], [data-live-stamp], [data-live-heading], [data-live-h1], [data-live-breadth-stamp], [data-live-bar], [data-live-distribution], [data-live], [data-live-sec], [data-live-sector-count], [data-live-sector-bar], [data-live-movers]')) {
  staticState.set(el, { children: [...el.childNodes].map(n => n.cloneNode(true)), klass: el.className, style: el.getAttribute('style'), label: el.getAttribute('aria-label') });
}
function restore(el: HTMLElement) {
  const saved = staticState.get(el); if (!saved || !touched.delete(el)) return;
  if (!el.matches('[data-live-distribution]')) el.replaceChildren(...saved.children.map(n => n.cloneNode(true)));
  el.className = saved.klass;
  saved.style == null ? el.removeAttribute('style') : el.setAttribute('style', saved.style);
  saved.label == null ? el.removeAttribute('aria-label') : el.setAttribute('aria-label', saved.label);
  delete el.dataset.dir;
  last.delete(el);
}
function write(el: HTMLElement, value: string) { el.textContent = value; touched.add(el); }
let generation = 0;
let uni: Promise<UniverseRow[]> | null = null;
function universe() {
  return uni ??= fetch('/universe.json').then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(x => x.rows ?? []).catch(() => { uni = null; return []; });
}
function li(sym: string, name: string, pct: number, k: string) {
  const li = document.createElement('li'), a = document.createElement('a');
  a.href = `/company/${sym.replace(/&/g, '_')}/`;
  const b = document.createElement('b'); b.textContent = sym; const sm = document.createElement('small'); sm.textContent = name; a.append(b, sm);
  const n = document.createElement('span'); n.className = `num ${k}`; n.textContent = sgn(pct, 1); li.append(a, n); return li;
}
async function apply(s: LiveState) {
  const gen = ++generation;
  for (const el of all('[data-lp]')) {
    const q = s.quotes.get(el.dataset.lp!); if (!q) { restore(el); continue; }
    const previous = last.get(el); write(el, `${el.dataset.prefix ?? '₹'}${num(q.px, 2)}`);
    last.set(el, q.px); glowPrice(el, previous, q.px);
  }
  for (const el of all('[data-lc]')) {
    const q = s.quotes.get(el.dataset.lc!); if (q?.pct == null) { restore(el); continue; }
    write(el, `${el.dataset.arrow != null ? (q.pct > 0 ? '▲ ' : q.pct < 0 ? '▼ ' : '') : ''}${sgn(q.pct, Number(el.dataset.dp ?? 2))}`); tone(el, q.pct);
  }
  for (const el of all('[data-live-stamp]')) {
    const price = el.parentElement?.querySelector<HTMLElement>('[data-lp]');
    const q = price?.dataset.lp && s.quotes.get(price.dataset.lp);
    if (q) write(el, `Last reported trade · ${quoteStamp(q.t)}. ${phaseNote(s.phase)}`); else restore(el);
  }
  const today = document.querySelector<HTMLElement>('[data-live-today]'); if (!today) return;
  const sel = '[data-live-h1], [data-live-heading], [data-live-breadth-stamp], [data-live-distribution], [data-live-bar], [data-live-sec], [data-live-sector-count], [data-live-sector-bar], [data-live-movers], [data-live="up"], [data-live="flat"], [data-live="down"]';
  const fallback = () => { for (const el of all(sel)) restore(el); delete today.dataset.liveOn; };
  if (s.phase !== 'continuous' || !s.fresh) { fallback(); return; }
  const rows = await universe(); if (gen !== generation) return;
  const priced = rows.flatMap(row => {
    const q = s.quotes.get(row[0]); return q?.pct == null ? [] : [{row, pct: q.pct, t: q.t}];
  });
  if (!rows.length || priced.length < rows.length * 0.6) { fallback(); return; }
  const ch = priced.map(x => x.pct), up = ch.filter(v => v > 0).length, down = ch.filter(v => v < 0).length, flat = ch.length - up - down;
  const t = Math.max(...priced.map(x => x.t));
  for (const el of all('[data-live-breadth-stamp]')) write(el, `Delayed through ${quoteStamp(t)} · ${num(priced.length)} of ${num(rows.length)} stocks`);
  for (const el of all('[data-live-heading]')) write(el, 'How quoted stocks are trading');
  for (const el of all('[data-live-h1]')) write(el, `${num(Math.max(up, down))} of ${num(priced.length)} quoted stocks are ${up >= down ? 'up' : 'down'} today.`);
  for (const [key, n] of [['up', up], ['flat', flat], ['down', down]] as const) for (const el of all(`[data-live="${key}"]`)) write(el, num(n));
  for (const [key, n] of [['u', up], ['f', flat], ['d', down]] as const) for (const el of all(`[data-live-bar="${key}"]`)) {
    el.style.width = `${(n / ch.length * 100).toFixed(1)}%`; touched.add(el);
  }
  for (const el of all('[data-live-distribution]')) { el.setAttribute('aria-label', `${num(up)} rose, ${num(flat)} were flat, ${num(down)} fell`); touched.add(el); }
  const by = new Map<string, number[]>();
  for (const {row, pct} of priced) (by.get(row[1]) ?? by.set(row[1], []).get(row[1])!).push(pct);
  const medians = new Map([...by].map(([sector, values]) => [sector, median(values)]));
  const scale = Math.max(1, ...[...medians.values()].map(x => Math.abs(x ?? 0)));
  for (const el of all('[data-live-sec]')) {
    const m = medians.get(el.dataset.liveSec!);
    write(el, m == null ? '—' : sgn(m)); tone(el, m ?? 0);
  }
  for (const el of all('[data-live-sector-count]')) write(el, num(by.get(el.dataset.liveSectorCount!)?.length ?? 0));
  for (const el of all('[data-live-sector-bar]')) {
    const m = medians.get(el.dataset.liveSectorBar!) ?? 0, w = Math.min(1, Math.abs(m) / scale) * 50;
    el.style.width = w.toFixed(1) + '%'; el.style.left = (m < 0 ? 50 - w : 50).toFixed(1) + '%';
    tone(el, m); touched.add(el);
  }
  const big = priced.filter(x => (x.row[5] ?? 0) >= 20000); // slot 3 is MA200, never market cap
  for (const key of ['up', 'down']) for (const el of all(`[data-live-movers="${key}"]`)) {
    const list = big.filter(x => key === 'up' ? x.pct > 0 : x.pct < 0).sort((a, b) => key === 'up' ? b.pct - a.pct : a.pct - b.pct);
    if (list.length) { el.replaceChildren(...list.slice(0, 6).map(x => li(x.row[0], x.row[2], x.pct, key))); touched.add(el); }
    else { const empty = document.createElement('li'); empty.textContent = key === 'up' ? 'No quoted gainers.' : 'No quoted decliners.'; el.replaceChildren(empty); touched.add(el); }
  }
  today.dataset.liveOn = '';
}
if (document.querySelector('[data-lp], [data-live-today]')) subscribeLive(apply, asOf);

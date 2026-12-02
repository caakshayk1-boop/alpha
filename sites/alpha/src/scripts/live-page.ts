import { subscribeLive, quoteStamp, phaseNote, type LiveState } from '../islands/live.ts';
import { glowPrice } from '@askakshay/ui/nse-quotes';

const asOf = document.documentElement.dataset.asof ?? null;
const num = (n: number, dp = 0) => n.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const sgn = (v: number, dp = 2) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%`;
const tone = (el: Element, v: number) => { el.classList.remove('up', 'down', 'flat'); el.classList.add(v > 0 ? 'up' : v < 0 ? 'down' : 'flat'); };
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const last = new WeakMap<HTMLElement, number>();
const staticState = new Map<HTMLElement, { children: Node[]; klass: string; style: string | null; label: string | null }>();
const touched = new Set<HTMLElement>();
for (const el of all('[data-lp], [data-lc], [data-live-stamp]')) {
  staticState.set(el, { children: [...el.childNodes].map(n => n.cloneNode(true)), klass: el.className, style: el.getAttribute('style'), label: el.getAttribute('aria-label') });
}
function restore(el: HTMLElement) {
  const saved = staticState.get(el); if (!saved || !touched.delete(el)) return;
  el.replaceChildren(...saved.children.map(n => n.cloneNode(true)));
  el.className = saved.klass;
  saved.style == null ? el.removeAttribute('style') : el.setAttribute('style', saved.style);
  saved.label == null ? el.removeAttribute('aria-label') : el.setAttribute('aria-label', saved.label);
  delete el.dataset.dir;
  last.delete(el);
}
function write(el: HTMLElement, value: string) { el.textContent = value; touched.add(el); }
function apply(s: LiveState) {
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
}
if (document.querySelector('[data-lp]')) subscribeLive(apply, asOf);

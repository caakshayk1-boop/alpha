/* The position sizer's sums (Batch 3, item 18, 5 Dec 2026): reads the four fields and runs lib/sizer.ts —
 * the book's own arithmetic — as they change. Formatting mirrors lib/fmt.ts (Indian grouping, the true
 * minus). Without this script the panel states the rule and waits; nothing here is sent anywhere. */
import { sizePosition } from '../lib/sizer.ts';

const inr = (v: number) => `₹${v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (el: HTMLInputElement | null) => {
  const v = el ? Number.parseFloat(el.value) : NaN;
  return Number.isFinite(v) ? v : NaN;
};

function init() {
  const root = document.querySelector<HTMLElement>('[data-sizer]');
  if (!root || root.dataset.sizerBound) return;
  root.dataset.sizerBound = '1';
  const ticket = root.querySelector<HTMLInputElement>('[data-sizer-ticket]');
  const engine = root.querySelector<HTMLSelectElement>('[data-sizer-engine]');
  const ref = root.querySelector<HTMLInputElement>('[data-sizer-ref]');
  const stop = root.querySelector<HTMLInputElement>('[data-sizer-stop]');
  const out = (name: string) => root.querySelector<HTMLElement>(`[data-sizer-${name}]`);
  const note = root.querySelector<HTMLElement>('[data-sizer-note]');
  if (!ticket || !engine || !ref || !stop) return;

  const run = () => {
    const s = sizePosition({ ticket: num(ticket), engine: engine.value, ref: num(ref), stop: num(stop) });
    const set = (name: string, text: string) => { const el = out(name); if (el) el.textContent = text; };
    if (!s) {
      for (const n of ['allocation', 'shares', 'deployed', 'leftover', 'risk-share', 'risk']) set(n, '—');
      if (note) note.textContent = 'Enter a signal close and a stop to see the book\u2019s sums. One share dearer than the rule\u2019s share of the ticket is the book\u2019s own refusal — it takes nothing.';
      return;
    }
    set('allocation', `${inr(s.allocation)} · ${Math.round(s.weight * 100)}% of the ticket`);
    set('shares', s.tooDear ? 'None — one share costs more than the allocation' : s.shares.toLocaleString('en-IN'));
    set('deployed', s.tooDear ? inr(0) : inr(s.deployed));
    set('leftover', inr(s.leftover));
    set('risk-share', s.riskPerShare == null ? 'The stop is not below the signal close — no book pick is shaped like this' : inr(s.riskPerShare));
    set('risk', s.plannedRisk == null ? '—' : `${inr(s.plannedRisk)} · ${s.riskPctOfTicket}% of the ticket`);
    if (note) note.textContent = s.tooDear
      ? 'The book\u2019s refusal: one share costs more than this rule\u2019s share of the ticket, so the book takes nothing.'
      : 'The book\u2019s sums, on your numbers. Compare any position in the Book against them.';
  };
  for (const el of [ticket, engine, ref, stop]) el.addEventListener('input', run);
  engine.addEventListener('change', run);
  run();
}
init();
document.addEventListener('astro:page-load', init);

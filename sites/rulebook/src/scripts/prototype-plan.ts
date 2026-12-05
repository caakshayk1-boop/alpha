/**
 * The Freedom Planner prototype's plan page: reads the form, runs src/lib/freedom.ts, and
 * paints the result and the three levers on every keystroke. Nothing is fetched, sent or
 * stored — the numbers live in this page's memory only, and the page says so.
 */
import { freedomPlan, realAnnualRate, monthlyRate, requiredMonthly, dateAfterMonths } from '../lib/freedom.ts';
import { rs } from '../lib/fmt.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;
const num = (id: string): number => {
  const el = $<HTMLInputElement>(id);
  const v = el ? Number(el.value.replace(/[^0-9.]/g, '')) : NaN;
  return Number.isFinite(v) && v > 0 ? v : 0;
};
const monthName = (d: Date) => d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const yearsText = (months: number) => {
  const y = Math.floor(months / 12), m = months % 12;
  return `${y} year${y === 1 ? '' : 's'}${m ? ` and ${m} month${m === 1 ? '' : 's'}` : ''}`;
};

function render() {
  const income = num('p-income'), spend = num('p-spend'), current = num('p-current');
  const returnPct = num('p-return'), inflationPct = num('p-inflation');
  const multiple = Number(document.querySelector<HTMLInputElement>('input[name="p-multiple"]:checked')?.value ?? 25);
  const age = num('p-age'), targetAge = num('p-target-age');
  const levers = { saveMore: num('p-lever-save'), earnMore: num('p-lever-earn'), spendLess: num('p-lever-spend') };
  const now = new Date();
  const plan = freedomPlan({ income, spend, current, returnPct, inflationPct, multiple }, levers, now);

  const set = (id: string, text: string) => { const el = $(id); if (el) el.textContent = text; };
  set('r-number', rs(plan.freedomNumber));
  set('r-number-note', `${multiple} × one year of spending (${rs(spend)} a month).`);

  if (plan.months === null) {
    set('r-when', 'Not reached on these numbers');
    set('r-sub', plan.monthlySaving <= 0
      ? 'Spending takes the whole income, so the pile never grows. The levers below show what changes that.'
      : 'Even a hundred years of this is not enough. The levers below show what changes that.');
  } else if (plan.months === 0) {
    set('r-when', 'Already there');
    set('r-sub', 'What you have saved already covers the freedom number. Work is, on these numbers, already optional.');
  } else {
    const ageNote = age > 0 ? ` You would be about ${Math.round((age + plan.months / 12) * 10) / 10}.` : '';
    set('r-when', `Freedom date: ${monthName(plan.freedomDate!)}`);
    set('r-sub', `${yearsText(plan.months)} from now, saving ${rs(plan.monthlySaving)} a month at a real return of ${(realAnnualRate(returnPct, inflationPct) * 100).toFixed(1)}% a year.${ageNote}`);
  }

  const targetRow = $('r-target-row');
  if (targetRow) {
    if (age > 0 && targetAge > age) {
      const months = Math.round((targetAge - age) * 12);
      const need = requiredMonthly(current, monthlyRate(realAnnualRate(returnPct, inflationPct)), plan.freedomNumber, months);
      targetRow.hidden = false;
      set('r-target', need === null || need <= 0
        ? `To be free by ${targetAge}, what you already have is enough — no monthly saving is needed.`
        : `To be free by ${targetAge}: save ${rs(Math.ceil(need))} a month — ${need > plan.monthlySaving ? `${rs(Math.ceil(need - plan.monthlySaving))} more than now` : 'within what you save now'}.`);
    } else targetRow.hidden = true;
  }

  const paintLever = (id: string, res: { months: number | null; soonerBy: number | null }) => {
    const el = $(id); if (!el) return;
    const when = el.querySelector<HTMLElement>('[data-when]'), gain = el.querySelector<HTMLElement>('[data-gain]');
    if (!when || !gain) return;
    if (res.months === null) { when.textContent = 'Still not reached'; gain.textContent = 'This lever alone is not enough'; gain.className = 'none'; return; }
    if (res.months === 0) { when.textContent = 'Freedom date: already there'; gain.textContent = ''; gain.className = ''; return; }
    when.textContent = `Freedom date: ${monthName(dateAfterMonths(now, res.months))}`;
    gain.textContent = res.soonerBy && res.soonerBy > 0 ? `${res.soonerBy} month${res.soonerBy === 1 ? '' : 's'} sooner` : 'No change';
    gain.className = res.soonerBy && res.soonerBy > 0 ? '' : 'none';
  };
  paintLever('lever-save', plan.levers.saveMore);
  paintLever('lever-earn', plan.levers.earnMore);
  paintLever('lever-spend', plan.levers.spendLess);
}

document.querySelectorAll('input').forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});
render();

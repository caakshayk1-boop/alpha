/**
 * The Freedom Planner prototype's plan page: reads the form, runs src/lib/freedom.ts, and
 * paints the result and the three levers on every keystroke. Nothing is fetched, sent or
 * stored — the numbers live in this page's memory only, and the page says so.
 */
import { freedomPlan, realAnnualRate, monthlyRate, requiredMonthly, dateAfterMonths } from '../lib/freedom.ts';
import { planPath } from '../lib/path-points.ts';
import { rs } from '../lib/fmt.ts';
import { bindForecastSlider, setForecastPoints } from '@askakshay/ui/components/forecast-slider-client.mjs';
import { bindAllocDonut, setDonutSegments } from '@askakshay/ui/components/alloc-donut-client.mjs';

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
  /* The sticky answer strip (mobile fix, 6 Dec 2026): a mirror of the number and the date, pinned
     above the tab bar while the form scrolls. It repeats the result section's own words — the
     section itself stays the live, announced original. */
  const mirror = (id: string, text: string) => { const el = $(id); if (el) el.textContent = text; };
  set('r-number', rs(plan.freedomNumber));
  mirror('ps-number', rs(plan.freedomNumber));
  set('r-number-note', `${multiple} × one year of spending (${rs(spend)} a month).`);

  if (plan.months === null) {
    set('r-when', 'Not reached on these numbers');
    mirror('ps-when', 'Not reached on these numbers');
    set('r-sub', plan.monthlySaving <= 0
      ? 'Spending takes the whole income, so the pile never grows. The levers below show what changes that.'
      : 'Even a hundred years of this is not enough. The levers below show what changes that.');
  } else if (plan.months === 0) {
    set('r-when', 'Already there');
    mirror('ps-when', 'Already there');
    set('r-sub', 'What you have saved already covers the freedom number. Work is, on these numbers, already optional.');
  } else {
    const ageNote = age > 0 ? ` You would be about ${Math.round((age + plan.months / 12) * 10) / 10}.` : '';
    set('r-when', `Freedom date: ${monthName(plan.freedomDate!)}`);
    mirror('ps-when', `Freedom date: ${monthName(plan.freedomDate!)}`);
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

  /* The path explorer (DESIGN.md §8.5): the slider walks THIS plan's path — every point is
     planPath's readout of freedom.ts's own futureValue, so a figure the slider shows is the
     plan's figure. The walk runs to the freedom month when there is one; when there is not,
     it runs 600 months and its last stop says how far short the pile still stands. A plan
     already at its number has no walk: the state sentence stands where the slider was. */
  const explorer = document.querySelector<HTMLElement>('[data-path-explorer]');
  const sliderRoot = explorer?.querySelector<HTMLElement>('[data-forecast-slider]');
  const pathState = explorer?.querySelector<HTMLElement>('[data-path-state]');
  if (explorer && sliderRoot && pathState) {
    if (plan.months === 0) {
      sliderRoot.hidden = true;
      pathState.hidden = false;
      pathState.textContent = 'Already there on these numbers — the path starts at your freedom number, so there is no walk to explore.';
    } else {
      sliderRoot.hidden = false;
      pathState.hidden = true;
      const horizon = plan.months ?? 600;
      const points = planPath({ income, spend, current, returnPct, inflationPct, multiple }, now, horizon).map((p) => ({
        label: p.month === 0 ? `Today — ${monthName(p.date)}` : monthName(p.date),
        value: p.value,
        valueText: rs(p.value),
        note: p.month === 0
          ? 'The pile as it stands today.'
          : plan.months != null && p.month === plan.months
            ? 'The month the pile reaches your freedom number.'
            : plan.months == null && p.month === horizon
              ? `The end of this walk — still ${rs(plan.freedomNumber - p.value)} short of the freedom number.`
              : age > 0
                ? `You would be about ${Math.round((age + p.month / 12) * 10) / 10}.`
                : '',
      }));
      bindForecastSlider(sliderRoot);
      setForecastPoints(sliderRoot, points, { target: plan.freedomNumber, crossingLabel: 'Freedom number reached' });
    }
  }

  /* The month's split (DESIGN.md §8.5): the donut draws the plan's own two destinations for
     the month — what is spent, and the surplus saved towards the freedom number. Display
     only: the amounts are the form's own figures, and a side with nothing in it takes no
     arc and is named in the note instead. When there is no surplus, the ring's whole is
     what is spent, and its centre says so. */
  const donutRoot = document.querySelector<HTMLElement>('[data-alloc-donut]');
  if (donutRoot && donutRoot.querySelector('[data-donut-segments]')) {
    bindAllocDonut(donutRoot);
    const saving = plan.monthlySaving;
    const segments = [
      { id: 'spend', label: 'Monthly spending', amount: spend, amountText: rs(spend) },
      { id: 'save', label: 'Saved towards the freedom number', amount: saving, amountText: rs(saving) },
    ];
    const excluded = segments.filter((s) => !(s.amount > 0)).map((s) => s.label);
    const excludedText = excluded.length === 1
      ? (excluded[0].startsWith('Saved')
        ? `${excluded[0]} takes no part of the ring on these numbers — spending takes the whole income, so there is no surplus to split.`
        : `${excluded[0]} takes no part of the ring on these numbers — nothing is spent, so the whole month is saved.`)
      : excluded.length > 1
        ? `${excluded.join(' and ')} take no part of the ring on these numbers.`
        : '';
    setDonutSegments(donutRoot, segments, {
      totalText: rs(saving > 0 ? income : spend),
      centreLabel: saving > 0 ? 'each month' : 'spent each month',
      readoutDefault: spend + Math.max(0, saving) <= 0
        ? 'There is no month to split on these numbers yet — an income and a spending figure are what the split is made from.'
        : 'Choose a part of the ring — or a line beside it — to read its share.',
      excludedText,
    });
  }
}

document.querySelectorAll('input').forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});
render();

/* The strip shows only while the result section itself is off screen — while the reader is in
   the form or the levers below — and steps aside whenever the real result is in view. */
{
  const strip = document.getElementById('proto-strip');
  const result = document.querySelector('.proto-result');
  if (strip && result && 'IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      for (const e of entries) strip.hidden = e.isIntersecting;
    }, { rootMargin: '-80px 0px 0px 0px' }).observe(result);
  } else if (strip) strip.hidden = true;
}

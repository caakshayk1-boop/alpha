import { clearPriceGlow, glowPrice } from '../nse-quotes.mjs';

// A presentation-layer summary: models supply dated marks and amounts from the trade ledger, never from private browser state.
const date = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v + 'T00:00:00Z'));
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const dayLabel = (s) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(s + 'T00:00:00Z'));
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const tone = (v) => !num(v) || v === 0 ? 'flat' : v > 0 ? 'up' : 'down';
export const money = (v) => !num(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + rupees.format(Math.abs(v));
const totalOf = (vs) => vs.reduce((sum, v) => sum + Math.round(v * 100), 0) / 100;

export function pnlSummary(rows) {
  const measured = rows.filter((x) => num(x.value) && date(x.day));
  const days = measured.map((x) => x.day).sort();
  return { count: rows.length, measured: measured.length, value: rows.length && measured.length === rows.length ? totalOf(measured.map((x) => x.value)) : null,
    dates: days.length === 0 ? null : days[0] === days.at(-1) ? dayLabel(days[0]) : `${dayLabel(days[0])} to ${dayLabel(days.at(-1))}` };
}

export function ledgerNote(summary, kind) {
  const isOpen = kind === 'open';
  if (!summary.count) return isOpen ? 'No open positions.' : 'No closed trades yet.';
  const noun = isOpen ? 'Open' : 'Closed';
  const reason = isOpen ? 'dated ledger marks' : 'booked results';
  return `${summary.count} ${noun.toLowerCase()} · ${summary.measured} of ${summary.count} with ${reason}${summary.dates ? ` · ${summary.dates}` : ''}${summary.measured < summary.count ? ' · Total withheld' : ''}`;
}

const fmt = (t) => new Date((t + 19800) * 1000).toISOString().slice(11, 16);
const quoteRange = (session, earliest, latest) =>
  `${dayLabel(session)}, ${fmt(earliest)}${fmt(earliest) === fmt(latest) ? '' : `–${fmt(latest)}`} IST`;

/** A delayed estimate for the covered slice only. Never fill gaps with ledger marks or project a book total. */
export function pnlCoverage(state, rows, mark, now) {
  const count = rows.length;
  if (!count || state?.phase !== 'continuous' || !date(state.session) || !(state.quotes instanceof Map))
    return { count, covered: 0, value: null, range: null, basis: null, active: false };
  let earliest = Infinity, latest = 0;
  const values = [], included = [];
  for (const [index, row] of rows.entries()) {
    const q = state.quotes.get(row.sym);
    if (!q || !num(q.t) || !(q.t > 0) || !num(q.px) || !(q.px > 0) ||
        (num(now) && (q.t * 1000 > now || now - q.t * 1000 > 1800000))) continue;
    const india = new Date((q.t + 19800) * 1000);
    if (!num(india.getTime()) || india.toISOString().slice(0, 10) !== state.session || !date(row.entryDay) ||
        row.entryDay > state.session || (date(row.markDay) && row.markDay >= state.session)) continue;
    let value;
    try { value = mark(row, q); } catch { continue; }
    if (!num(value)) continue;
    earliest = Math.min(earliest, q.t);
    latest = Math.max(latest, q.t);
    values.push(value);
    included.push(index);
  }
  return { count, covered: values.length, active: true,
    value: values.length ? totalOf(values) : null,
    basis: values.length ? state.session + ':' + included.join(',') : null,
    range: values.length ? quoteRange(state.session, earliest, latest) : null };
}

export function livePnl(state, rows, mark) {
  const c = pnlCoverage(state, rows, mark);
  return c.covered && c.covered === c.count
    ? { value: c.value, note: `${c.count} of ${c.count} open · Delayed quotes · ${c.range}` }
    : null;
}

export function bindPnl(mark) {
  const widgets = [...document.querySelectorAll('[data-paper-pnl-live]')].flatMap((el) => {
    const value = el.querySelector('[data-paper-estimate-value]');
    const label = el.querySelector('[data-paper-estimate-label]');
    const note = el.querySelector('[data-paper-estimate-note]');
    const payload = el.querySelector('[data-paper-pnl-input]');
    if (!value || !label || !note || !payload) return [];
    try { return [{ value, label, note, rows: JSON.parse(payload.getAttribute('data-paper-pnl-input')), basis: null, previous: null }]; }
    catch { return []; }
  });
  if (!widgets.length) return;
  let latest = null;
  const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const paint = () => {
    if (!latest) return;
    for (const widget of widgets) {
      const c = pnlCoverage(latest, widget.rows, mark, Date.now());
      const partial = c.covered > 0 && c.covered < c.count;
      write(widget.label, partial ? 'Delayed estimate · partial' : 'Delayed estimate');
      write(widget.value, money(c.value));
      if (c.basis && c.basis === widget.basis) glowPrice(widget.value, widget.previous, c.value);
      else clearPriceGlow(widget.value);
      widget.basis = c.basis;
      widget.previous = c.value;
      write(widget.note, c.covered ? `${c.covered} of ${c.count} positions · ${c.range}.${partial ? ' Covered positions only, not the book total.' : ' All open positions covered.'}`
        : c.active ? `0 of ${c.count} positions can be repriced with current quotes and usable fills.`
        : 'Paused outside continuous NSE trading. The dated ledger value above still applies.');
      widget.value.setAttribute('data-tone', tone(c.value));
    }
  };
  document.addEventListener('askakshay:quotes', (e) => { latest = e.detail; paint(); });
  window.setInterval(paint, 30000);
}

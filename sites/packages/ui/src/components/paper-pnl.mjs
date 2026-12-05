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

// All row and widget values share this gate. Closed is a last-trade estimate,
// and a published mark of that date always wins. Auction prints never reprice.
export function paperQuoteFor(state, row, now) {
  const session = state?.markSession ?? state?.session;
  const closed = state?.phase === 'closed' && date(state?.markSession);
  if ((!closed && state?.phase !== 'continuous') || !date(session) || !(state.quotes instanceof Map)) return null;
  const q = state.quotes.get(row.sym);
  if (!q || !num(q.t) || !(q.t > 0) || !num(q.px) || !(q.px > 0) ||
      (num(now) && (q.t * 1000 > now || (!closed && now - q.t * 1000 > 1800000)))) return null;
  const india = new Date((q.t + 19800) * 1000);
  if (!num(india.getTime()) || india.toISOString().slice(0, 10) !== session || !date(row.entryDay) ||
      row.entryDay > session || (date(row.markDay) && row.markDay >= session)) return null;
  const minute = india.getUTCHours() * 60 + india.getUTCMinutes();
  const closeLimit = session >= '2026-12-07' ? 945 : 930;
  if (closed ? (minute < 900 || minute > closeLimit) : (minute < 555 || minute >= 930)) return null;
  return q;
}

/** A repriced subtotal is diagnostic only; the UI never shows it as the book total. */
export function pnlCoverage(state, rows, mark, now) {
  const count = rows.length;
  const session = state?.markSession ?? state?.session;
  if (!count || (state?.phase !== 'continuous' && !(state?.phase === 'closed' && date(state?.markSession))) || !date(session) || !(state.quotes instanceof Map))
    return { count, covered: 0, value: null, range: null, basis: null, active: false };
  let earliest = Infinity, latest = 0;
  const values = [], included = [];
  for (const [index, row] of rows.entries()) {
    const q = paperQuoteFor(state, row, now);
    if (!q) continue;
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
    basis: values.length ? session + ':' + included.join(',') : null,
    range: values.length ? quoteRange(session, earliest, latest) : null };
}

export function livePnl(state, rows, mark) {
  const c = pnlCoverage(state, rows, mark);
  return c.covered && c.covered === c.count
    ? { value: c.value, note: `${c.count} of ${c.count} open · Delayed quotes · ${c.range}` }
    : null;
}

export const completeEstimate = coverage => coverage.covered > 0 && coverage.covered === coverage.count ? coverage.value : null;

export function bindPnl(mark) {
  const widgets = [...document.querySelectorAll('[data-paper-pnl-live]')].flatMap((el) => {
    const value = el.querySelector('[data-paper-estimate-value]');
    const label = el.querySelector('[data-paper-estimate-label]');
    const note = el.querySelector('[data-paper-estimate-note]');
    const payload = el.querySelector('[data-paper-pnl-input]');
    if (!value || !label || !note || !payload) return [];
    /* The strip's head line carries the estimate as a state word (Wave A): it stands in the card's
       summary, outside this article, so it is found through the strip's own section. */
    const head = el.closest('.paper-pnl')?.querySelector('[data-paper-estimate-head]') ?? null;
    try { return [{ value, label, note, head, rows: JSON.parse(payload.getAttribute('data-paper-pnl-input')), basis: null, previous: null }]; }
    catch { return []; }
  });
  if (!widgets.length) return;
  let latest = null;
  const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const paint = () => {
    if (!latest) return;
    for (const widget of widgets) {
      const c = pnlCoverage(latest, widget.rows, mark, Date.now());
      const full = c.covered > 0 && c.covered === c.count;
      const closed = latest.phase === 'closed';
      const label = closed ? 'Last-trade estimate · market closed' : 'Delayed estimate';
      const key = full ? latest.phase + ':' + c.basis : null;
      const value = completeEstimate(c);
      write(widget.label, label);
      write(widget.value, value == null ? 'Not available' : money(value));
      widget.value.classList.toggle('is-waiting', value == null);
      if (key && key === widget.basis) glowPrice(widget.value, widget.previous, value);
      else clearPriceGlow(widget.value);
      widget.basis = key;
      widget.previous = value;
      write(widget.note, full ? `${c.count} of ${c.count} positions · ${c.range}. ${closed ? 'Last trades, not the published close.' : 'Delayed and unofficial.'}`
        : c.active ? `${c.covered} of ${c.count} positions have comparable ${closed ? 'last trades' : 'delayed quotes'}. Estimate withheld; use the dated ledger value above.`
        : 'No repricing in this market phase. The dated ledger value above still applies.');
      widget.value.setAttribute('data-tone', tone(value));
      /* The head's state word resolves with the estimate: pending until a full-coverage estimate
         exists, then the estimate itself — the strip's collapsed line never claims more than the
         fold can show. */
      if (widget.head) {
        write(widget.head, full ? `${closed ? 'Last-trade estimate' : 'Delayed estimate'} ${money(value)}` : closed ? 'Last-trade estimate withheld' : 'Delayed estimate pending');
        widget.head.setAttribute('data-tone', full ? tone(value) : 'flat');
      }
    }
  };
  document.addEventListener('askakshay:quotes', (e) => { latest = e.detail; paint(); });
  if (window.__paperQuoteState) { latest = window.__paperQuoteState; paint(); }
  window.setInterval(paint, 30000);
}

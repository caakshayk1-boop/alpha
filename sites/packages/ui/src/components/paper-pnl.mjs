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

export function livePnl(state, rows, mark) {
  if (!rows.length || state?.phase !== 'continuous' || !date(state.session) || !(state.quotes instanceof Map)) return null;
  let earliest = Infinity, latest = 0;
  const values = rows.map((row) => {
    const q = state.quotes.get(row.sym);
    if (!q || !num(q.t) || !(q.t > 0) || !num(q.px) || !(q.px > 0)) return null;
    const india = new Date((q.t + 19800) * 1000);
    if (!num(india.getTime()) || india.toISOString().slice(0, 10) !== state.session || !date(row.entryDay) || row.entryDay > state.session || (date(row.markDay) && row.markDay >= state.session)) return null;
    let value;
    try { value = mark(row, q); } catch { return null; }
    if (!num(value)) return null;
    earliest = Math.min(earliest, q.t);
    latest = Math.max(latest, q.t);
    return value;
  });
  if (values.some((v) => v == null)) return null;
  const fmt = (t) => new Date((t + 19800) * 1000).toISOString().slice(11, 16);
  return { value: totalOf(values), note: `${rows.length} of ${rows.length} open · Delayed quotes · ${dayLabel(state.session)}, ${fmt(earliest)}${fmt(earliest) === fmt(latest) ? '' : `–${fmt(latest)}`} IST` };
}

export function bindPnl(mark) {
  const widgets = [...document.querySelectorAll('[data-paper-pnl-live]')].flatMap((el) => {
    const value = el.querySelector('[data-paper-pnl-value]');
    const note = el.querySelector('[data-paper-pnl-note]');
    const payload = el.querySelector('[data-paper-pnl-input]');
    if (!value || !note || !payload) return [];
    try { return [{ value, note, rows: JSON.parse(payload.getAttribute('data-paper-pnl-input')), baseline: { value: value.textContent, note: note.textContent, tone: value.getAttribute('data-tone') } }]; }
    catch { return []; }
  });
  if (!widgets.length) return;
  document.addEventListener('askakshay:quotes', (event) => {
    for (const widget of widgets) {
      const live = livePnl(event.detail, widget.rows, mark);
      const value = live ? money(live.value) : widget.baseline.value;
      const note = live?.note ?? widget.baseline.note;
      if (widget.value.textContent !== value) widget.value.textContent = value;
      if (widget.note.textContent !== note) widget.note.textContent = note;
      widget.value.setAttribute('data-tone', live ? tone(live.value) : widget.baseline.tone);
    }
  });
}

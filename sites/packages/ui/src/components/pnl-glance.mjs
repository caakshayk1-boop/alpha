// P&L at a glance (12 Dec 2026): one total, where it comes from, and the same split by engine.
// Pure: each site passes amounts it already prints (its own open and booked totals and the rows behind
// them); nothing here reads a ledger. A total is published only when both of its parts are; a missing
// part keeps the total withheld instead of quietly treating it as zero.
import { money, tone } from './paper-pnl.mjs';

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const paise = (v) => Math.round(v * 100);
/** Adds amounts to the paisa; null when any part is missing. */
export const sum = (...vs) => (vs.length && vs.every(num) ? vs.reduce((a, v) => a + paise(v), 0) / 100 : null);

/** The headline: open + booked, or null (withheld) when either part is missing. */
export function glanceTotal(open, booked) {
  return { open: num(open) ? open : null, booked: num(booked) ? booked : null, total: sum(open, booked) };
}

/** Widths for the split bar: each part's share of |open| + |booked|, in whole percent that add to 100.
 *  Null when there is nothing to draw (a missing part, or both zero). */
export function splitBar(open, booked) {
  if (!num(open) || !num(booked)) return null;
  const a = Math.abs(open), b = Math.abs(booked);
  if (a + b === 0) return null;
  const openPct = Math.round((a * 100) / (a + b));
  return { open: openPct, booked: 100 - openPct, openTone: tone(open), bookedTone: tone(booked) };
}

/** Per-engine rows with their totals, plus a remainder row when the rows do not add up to the headline,
 *  so the table can never silently disagree with the figure above it. Amounts compared to the paisa. */
export function glanceRows(rows, headline, remainderName = 'Not assigned to an engine') {
  const out = rows.map((row) => ({ ...row, total: sum(row.open?.value, row.booked?.value) }));
  const gap = (key) => {
    const want = headline?.[key];
    const parts = out.map((row) => row[key]?.value);
    if (!num(want) || !parts.every(num)) return 0;
    return (paise(want) - parts.reduce((a, v) => a + paise(v), 0)) / 100;
  };
  const openGap = gap('open'), bookedGap = gap('booked');
  if (openGap !== 0 || bookedGap !== 0) {
    out.push({ name: remainderName, remainder: true, open: { n: null, value: openGap }, booked: { n: null, value: bookedGap }, total: sum(openGap, bookedGap) });
  }
  return out;
}

/** Signed money, or the withheld word. */
export const amount = (v) => (num(v) ? money(v) : 'Withheld');
export { money, tone };

/* The Record's Console layer figures (design direction, 5 Dec 2026): the P&L calendar and the engine
   statements' best/worst closes. Everything here is a selection or a sum of closes the Record already
   publishes — the same closed lifecycles, with their filed net R — grouped by exit day or scanned for
   extremes. Nothing is recomputed from prices, nothing is marked daily: the ledger records exits, so a
   day's figure is the sum of that day's exits and a day with no exits has no figure at all. Pure: the
   page passes the closes in. */
export interface ConsoleClose { sym: string; engineName: string; r: number; exitDay: string }
export interface CalCell {
  date: string; day: number;
  /** false for days outside the ledger's recorded span (before its first day, after its last). */
  inSpan: boolean;
  /** the day's summed net R, or null when nothing closed that day — an absence, never a flat zero. */
  r: number | null;
  closes: ConsoleClose[];
}
export interface CalMonth {
  key: string; label: string;
  /** sum of the month's day figures; the months add up to the book's published total. */
  totalR: number; closes: number;
  /** Monday-first weeks; null pads the first and last week outside the month. */
  weeks: (CalCell | null)[][];
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parse = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; };
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
/** Monday-first offset of a weekday (0 = Monday … 6 = Sunday), from the UTC calendar. */
const mondayOffset = (y: number, m: number, d: number) => (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function pnlCalendar(closes: readonly ConsoleClose[], span: { first?: string; last?: string }): CalMonth[] {
  if (!closes.length) return [];
  const byDay = new Map<string, ConsoleClose[]>();
  for (const c of closes) { const rows = byDay.get(c.exitDay) ?? []; rows.push(c); byDay.set(c.exitDay, rows); }
  for (const rows of byDay.values()) rows.sort((a, b) => a.engineName.localeCompare(b.engineName) || a.sym.localeCompare(b.sym));
  const sorted = [...byDay.keys()].sort();
  const first = parse(sorted[0]), lastMonth = parse(span.last ?? sorted[sorted.length - 1]);
  const months: CalMonth[] = [];
  let { y, m } = first;
  while (y < lastMonth.y || (y === lastMonth.y && m <= lastMonth.m)) {
    const dim = daysInMonth(y, m);
    const cells: (CalCell | null)[] = Array.from({ length: mondayOffset(y, m, 1) }, () => null);
    let total = 0, count = 0;
    for (let d = 1; d <= dim; d++) {
      const date = iso(y, m, d);
      const rows = byDay.get(date) ?? [];
      const r = rows.length ? r2(rows.reduce((a, c) => a + c.r, 0)) : null;
      if (r != null) { total += r; count += rows.length; }
      cells.push({ date, day: d, inSpan: (!span.first || date >= span.first) && (!span.last || date <= span.last), r, closes: rows });
    }
    while (cells.length % 7) cells.push(null);
    const weeks: (CalCell | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    months.push({ key: iso(y, m, 1), label: `${MONTHS[m - 1]} ${y}`, totalR: r2(total), closes: count, weeks });
    if (m === 12) { y++; m = 1; } else m++;
  }
  return months;
}

/** The best and worst of a set of closes, as published: the largest and smallest filed net R.
    Ties go to the earliest exit day, then the symbol, so the answer never depends on input order. */
export function closeExtremes<T extends { sym: string; r: number; exitDay: string }>(closes: readonly T[]): { best: T; worst: T } | null {
  if (!closes.length) return null;
  const byRank = (a: T, b: T) => a.exitDay.localeCompare(b.exitDay) || a.sym.localeCompare(b.sym);
  const best = closes.reduce((a, b) => (b.r > a.r || (b.r === a.r && byRank(b, a) < 0) ? b : a));
  const worst = closes.reduce((a, b) => (b.r < a.r || (b.r === a.r && byRank(b, a) < 0) ? b : a));
  return { best, worst };
}

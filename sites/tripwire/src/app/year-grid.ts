/* The record at a glance (2 Jan 2027, after AK's reel on React Activity Calendar): every weekday from the first recorded close
   to the latest close, one cell each, carrying the net R of the positions that closed that day. Built here rather than taken as a
   dependency because the library's levels count activity, while this grid needs a sign (gain or loss) and must never draw a day
   with no closes as zero: the ledger records exits, not daily marks, so a blank day is an absence. Pure, so it is tested. */
export type GridDay = { date: string; r: number | null; n: number; level: -3 | -2 | -1 | 0 | 1 | 2 | 3 | null };
export type GridWeek = { start: string; days: (GridDay | null)[] };
export type YearGrid = { weeks: GridWeek[]; months: { col: number; label: string }[]; best: GridDay | null; worst: GridDay | null; totalR: number; closes: number; days: number; first: string | null; last: string | null };

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const day = (s: string) => Date.parse(s + 'T00:00:00Z');
const round = (v: number) => Math.round(v * 100) / 100;
/* Shade steps by size of the day's net R: under half an R, under one and a half, larger. */
export const levelOf = (r: number | null): GridDay['level'] => r == null ? null : r === 0 ? 0 : (Math.sign(r) * (Math.abs(r) < 0.5 ? 1 : Math.abs(r) < 1.5 ? 2 : 3)) as GridDay['level'];

export function yearGrid(closed: { exitDay: string; r: number }[], asOf: string | null, maxWeeks = 53): YearGrid {
  const by = new Map<string, { r: number; n: number }>();
  for (const c of closed) { const b = by.get(c.exitDay) ?? { r: 0, n: 0 }; b.r = round(b.r + c.r); b.n++; by.set(c.exitDay, b); }
  const dates = [...by.keys()].sort();
  const first = dates[0] ?? null;
  const last = asOf && (!dates.length || asOf >= dates.at(-1)!) ? asOf : dates.at(-1) ?? null;
  const empty: YearGrid = { weeks: [], months: [], best: null, worst: null, totalR: 0, closes: 0, days: 0, first, last };
  if (!first || !last) return empty;
  const monday = (t: number) => t - ((new Date(t).getUTCDay() + 6) % 7) * 864e5;
  let start = monday(day(first));
  const end = day(last);
  const minStart = monday(end) - (maxWeeks - 1) * 7 * 864e5;
  if (start < minStart) start = minStart;
  const weeks: GridWeek[] = []; const months: YearGrid['months'] = [];
  let best: GridDay | null = null, worst: GridDay | null = null, totalR = 0, closes = 0, days = 0, lastMonth = -1;
  for (let w = start; w <= end; w += 7 * 864e5) {
    const days5: (GridDay | null)[] = [];
    for (let i = 0; i < 5; i++) {
      const t = w + i * 864e5; const s = iso(t);
      if (t > end || t < day(first) - 6 * 864e5) { days5.push(null); continue; }
      const b = by.get(s);
      const g: GridDay = { date: s, r: b ? b.r : null, n: b?.n ?? 0, level: levelOf(b ? b.r : null) };
      if (b) { days++; closes += b.n; totalR = round(totalR + b.r); if (!best || b.r > best.r!) best = g; if (!worst || b.r < worst.r!) worst = g; }
      days5.push(g);
    }
    const m = new Date(w).getUTCMonth();
    if (m !== lastMonth) { months.push({ col: weeks.length, label: MON[m] }); lastMonth = m; }
    weeks.push({ start: iso(w), days: days5 });
  }
  return { weeks, months, best, worst: worst && worst.r! < 0 ? worst : null, totalR, closes, days, first, last };
}
export const dayLabel = (s: string) => { const t = new Date(s + 'T00:00:00Z'); return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][t.getUTCDay()]} ${t.getUTCDate()} ${MON[t.getUTCMonth()]} ${t.getUTCFullYear()}`; };

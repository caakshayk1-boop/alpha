/** Computations for the Record's three revival widgets (Batch 4, 5 Dec 2026): the edition diff, the NAV
 *  curve and the session calendar. Every input is a published record — the written editions, the ledger's
 *  book days and the same trade rows the Record itself prints. Nothing here reconstructs a figure the
 *  published record does not carry: where an edition does not carry a field, the diff says so instead. */
import type { Edition } from '@rb/edition.ts';
import type { Ledger } from '@rb/ledger.ts';
import { heroSeries, type TradeRow } from '@rb/view.ts';

/* ── 19 · the edition diff: the two most recent published editions, compared field by field ── */

export interface ScreenChange { id: string; name: string; prevPassed: number | null; nextPassed: number | null; added: string[]; removed: string[] }
export interface EditionDiff {
  prev: Edition; next: Edition;
  /** True when any book field differs between the two editions. */
  bookMoved: boolean;
  equityDelta: number | null; returnDelta: number | null; benchDelta: number | null;
  openDelta: number; closedDelta: number;
  closedToday: Edition['closed_today'];
  /** One row per screen either edition carries; empty when neither carries a screen listing. */
  screens: ScreenChange[];
  breakoutsAdded: string[]; breakoutsRemoved: string[];
}
const delta = (a: number | null, b: number | null) => (a == null || b == null ? null : Math.round((b - a) * 100) / 100);
export function diffEditions(prev: Edition, next: Edition): EditionDiff {
  const pb = prev.book, nb = next.book;
  const bookMoved = pb.as_of !== nb.as_of || pb.equity !== nb.equity || pb.return_pct !== nb.return_pct
    || pb.benchmark_pct !== nb.benchmark_pct || pb.open !== nb.open || pb.closed !== nb.closed;
  const byId = new Map<string, ScreenChange>();
  for (const s of prev.screens) byId.set(s.id, { id: s.id, name: s.name, prevPassed: s.passed, nextPassed: null, added: [], removed: [...s.listed] });
  for (const s of next.screens) {
    const row = byId.get(s.id) ?? { id: s.id, name: s.name, prevPassed: null, nextPassed: null, added: [], removed: [] };
    row.nextPassed = s.passed;
    const before = new Set(prev.screens.find((x) => x.id === s.id)?.listed ?? []);
    row.added = s.listed.filter((sym) => !before.has(sym));
    row.removed = (prev.screens.find((x) => x.id === s.id)?.listed ?? []).filter((sym) => !new Set(s.listed).has(sym));
    byId.set(s.id, row);
  }
  const prevBo = new Set(prev.breakouts.listed.map((x) => x.sym)), nextBo = new Set(next.breakouts.listed.map((x) => x.sym));
  return {
    prev, next, bookMoved,
    equityDelta: delta(pb.equity, nb.equity), returnDelta: delta(pb.return_pct, nb.return_pct), benchDelta: delta(pb.benchmark_pct, nb.benchmark_pct),
    openDelta: nb.open - pb.open, closedDelta: nb.closed - pb.closed,
    closedToday: next.closed_today,
    screens: [...byId.values()],
    breakoutsAdded: [...nextBo].filter((s) => !prevBo.has(s)), breakoutsRemoved: [...prevBo].filter((s) => !nextBo.has(s)),
  };
}

/* ── 21a · the NAV curve: the published cumulative-return series re-based to 100 at the first session ── */

export interface NavPoint { date: string; account: number | null; bench: number | null }
/** NAV is presentation only: 100 + the published cumulative return %, so the first recorded session reads 100
 *  on both lines and every later point is the Record's own figure on that basis. Gaps stay gaps. */
export function navSeries(L: Ledger): NavPoint[] {
  return heroSeries(L, 'all').map((p) => ({
    date: p.date,
    account: p.ret == null ? null : Math.round((100 + p.ret) * 100) / 100,
    bench: p.bench == null ? null : Math.round((100 + p.bench) * 100) / 100,
  }));
}

/* ── 21b · the session calendar: one cell per day, three states — recorded, an exchange session the book
 *  does not record, and every other day left plain. Counts are the Record's own rows counted per day. ── */

export interface CalDay { date: string; day: number; recorded: boolean; missing: boolean; opened: number; closed: number; openN: number | null }
export interface CalMonth { key: string; label: string; weeks: (CalDay | null)[][] }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function sessionCalendar(L: Ledger, rows: TradeRow[], missing: string[] | null): CalMonth[] {
  const days = L.book_days.filter((b) => b.screen_id === 'all').sort((a, b) => a.date.localeCompare(b.date));
  if (!days.length) return [];
  const byDate = new Map(days.map((d) => [d.date, d]));
  const missingSet = new Set(missing ?? []);
  const opened = new Map<string, number>(), closed = new Map<string, number>();
  for (const r of rows) {
    if (r.entry && r.status !== 'voided' && r.status !== 'pending') opened.set(r.entry, (opened.get(r.entry) ?? 0) + 1);
    if (r.exit && r.status === 'closed') closed.set(r.exit, (closed.get(r.exit) ?? 0) + 1);
  }
  const first = days[0].date, last = days[days.length - 1].date;
  const months: CalMonth[] = [];
  let cursor = first.slice(0, 7);
  while (cursor <= last.slice(0, 7)) {
    const [y, m] = cursor.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: (CalDay | null)[] = [];
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // blanks before the 1st, weeks start Monday
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const bd = byDate.get(iso);
      cells.push({
        date: iso, day: d, recorded: !!bd, missing: !bd && missingSet.has(iso),
        opened: opened.get(iso) ?? 0, closed: closed.get(iso) ?? 0, openN: bd?.open_n ?? null,
      });
    }
    while (cells.length % 7) cells.push(null);
    const weeks: (CalDay | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    months.push({ key: cursor, label: `${MONTHS[m - 1]} ${y}`, weeks });
    cursor = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  }
  return months;
}

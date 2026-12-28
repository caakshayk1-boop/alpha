/** Entry blocks derived from the ledger's own history (item 0r, Fix 1). Two rules, both read off what the record already holds:
 *
 *  COOLDOWN  A symbol whose position ended at its stop — the plain stop, a gap through it, or the break-even stop after
 *            Target 1 — is ineligible in EVERY engine for the next 10 sessions. The audit that filed this fix found ECLERX
 *            re-picked on four consecutive nights as it collapsed, because nothing anywhere remembered the stop.
 *  CAP       A symbol may be entered at most twice per engine in any rolling 30-day window. APLAPOLLO was entered four
 *            times in one engine inside a month; the third and fourth entries are the ones this rule refuses.
 *            From CAP_BOOK_FROM (28 Dec 2026, owner: "Fix both") the count is the BOOK's entries only: the paper book's own trades
 *            (planAutoBook) that were taken and not skipped at the open. Before it, every recorded pick counted, so a name the
 *            book's sector cap kept refusing was re-picked into the record night after night, filled the counter and was locked
 *            out for 30 days without the book ever holding it (103 of 136 refusals in the two months to 24 Dec). Earlier nights
 *            keep the count they were written under.
 *
 *  Pure: the caller passes the ledger and the night being written. Voided picks count for nothing — a pick struck from
 *  the record neither starts a cooldown nor fills the cap. Sessions are the calendar's own count (`sessionsBetween`),
 *  the same sessions the ledger's freshness checks use. */
import { sessionsBetween } from './calendar.ts';
import { RETIRED, SHADOW_ENGINES, type Ledger } from './ledger.ts';
import { planAutoBook } from './autobook.ts';

export const COOLDOWN_SESSIONS = 10;
export const CAP_PER_ENGINE = 2;
export const CAP_WINDOW_DAYS = 30;
export const CAP_BOOK_FROM = '2026-12-29';

export interface CooldownBlock { exitDay: string; /** sessions of the cooldown still to run after tonight (0 on the last blocked night) */ sessionsLeft: number }
export interface EntryBlocks {
  /** symbol → its latest stop-out still inside the cooldown window; applies to every engine */
  cooldown: Map<string, CooldownBlock>;
  /** engine → symbols that have already used their entries inside the window */
  capped: Map<string, Set<string>>;
}

const STOP_EXIT = /^Stop/;   // 'Stop', 'Stop (gapped through)', 'Stopped at break-even after Target 1' — a target or time exit is not a stop-out
const DAY_MS = 86_400_000;
const minusDays = (d: string, n: number): string => new Date(Date.parse(`${d}T00:00:00Z`) - n * DAY_MS).toISOString().slice(0, 10);

export function entryBlocks(l: Ledger, asOf: string): EntryBlocks {
  const cooldown = new Map<string, CooldownBlock>();
  // A shadow or retired engine's trades never block a live entry (28 Dec 2026): a shadow tests a different exit, and a retired engine is out of the book.
  const live = (p: Ledger['picks'][number]) => !l.voided?.[p.id] && !SHADOW_ENGINES.has(p.engine) && !RETIRED.has(p.engine);
  for (const p of l.picks) {
    if (!live(p)) continue;
    const o = l.outcomes[p.id];
    if (!o || o.status !== 'closed' || !o.exitDay || !o.reason || !STOP_EXIT.test(o.reason) || o.exitDay > asOf) continue;
    const elapsed = sessionsBetween(o.exitDay, asOf);
    if (elapsed > COOLDOWN_SESSIONS) continue;
    const prev = cooldown.get(p.sym);
    if (!prev || o.exitDay > prev.exitDay) cooldown.set(p.sym, { exitDay: o.exitDay, sessionsLeft: COOLDOWN_SESSIONS - elapsed });
  }
  const capped = new Map<string, Set<string>>();
  const from = minusDays(asOf, CAP_WINDOW_DAYS);
  const counts = new Map<string, number>();
  const booked = asOf >= CAP_BOOK_FROM
    ? new Set(planAutoBook(l).taken.filter((t) => { const st = l.outcomes[t.pick.id]?.status; return st !== 'skipped' && st !== 'void'; }).map((t) => t.pick.id))
    : null;
  for (const p of l.picks) {
    if (!live(p) || p.asOf < from || p.asOf >= asOf) continue;
    if (booked && !booked.has(p.id)) continue;
    const k = `${p.engine}|${p.sym}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  for (const [k, n] of counts) {
    if (n < CAP_PER_ENGINE) continue;
    const [engine, sym] = k.split('|');
    const set = capped.get(engine) ?? new Set<string>();
    set.add(sym); capped.set(engine, set);
  }
  return { cooldown, capped };
}

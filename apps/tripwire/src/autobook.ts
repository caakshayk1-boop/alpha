/** The automatic paper book. Every pick any engine writes down in the nightly record is taken on paper the same night, under two fixed limits:
 *  no more than 30 positions at a time (50 from the 3 Nov 2026 night), and no more than ₹1,00,000 in any one of them. Nothing here is chosen by hand and nothing is chosen
 *  with hindsight: it is a pure function of the append-only ledger, so every device shows the same book and it can be replayed.
 *
 *  A pick is taken on the night it is written, in order of score. It is refused, with the reason kept in the log, when
 *    - the symbol is already held by an earlier pick that has not closed;
 *    - one share costs more than the ticket;
 *    - the limit of positions is already running (30 before the 3 Nov 2026 night, 50 from it) (a position runs from its pick night until the day it closes; a pick skipped at the open frees its slot);
 *    - the pick was voided in the record.
 *  Size is the ticket divided by the signal close, rounded down. Entry, stop, time exit and costs are the tracker's, unchanged. */
import type { Ledger, LedgerPick, Outcome } from './ledger.ts';
import { entryTiming, RETIRED, SHADOW_ENGINES, takenAtFor } from './ledger.ts';


/** The limit on positions running at once. Nights before MAX_OPEN_FROM are judged under 30, as they always were, so no earlier night is re-planned; the 3 Nov 2026 night and later are judged under 50.
 *  Either way a name already held is never taken twice. */
export const MAX_OPEN = 30;
export const MAX_OPEN_FROM = '2026-11-03';
export const MAX_OPEN_NOW = 50;
export const maxOpenFor = (night: string, cfg: { maxOpen: number }): number => (night >= MAX_OPEN_FROM ? cfg.maxOpen : Math.min(cfg.maxOpen, MAX_OPEN));
/** Book rules are versioned like the eligibility rules, and a pick is judged by the version in force on ITS night, so no earlier night is re-sized.
 *  book-1 (before 27 Oct 2026): every pick takes the full ticket. book-2: a pick's ticket is the full ticket times its engine's weight, and no more than SECTOR_CAP positions may run in one sector.
 *  The weights follow what the back-test said on the day book-2 began and change only by a new version: Momentum, which the back-test did not support, takes a quarter ticket; Quality, which cannot be back-tested
 *  and is therefore on forward test, takes half. Results are kept in R (a multiple of the risk taken), which does not depend on ticket size, so the forward record that will judge the engines is untouched; only the rupee headline is smaller. */
export const BOOK_POLICY_FROM = '2026-10-27';
export const TICKET_WEIGHT: Record<string, number> = { MOM: 0.25, QLT: 0.5 };
/** The weight a retired engine took while it ran, for the record's own wording only (Short-Term, retired 28 Dec 2026). */
export const RETIRED_TICKET_WEIGHT: Record<string, number> = { ST: 0.25 };
export const SECTOR_CAP = 4;
export type BookRules = 'book-1' | 'book-2';
export const bookRulesOf = (asOf: string): BookRules => (asOf >= BOOK_POLICY_FROM ? 'book-2' : 'book-1');
/** The rupees put into one pick under the rules of its night. */
export const ticketFor = (p: { asOf: string; engine: string }, full: number): number => (bookRulesOf(p.asOf) === 'book-2' ? full * (TICKET_WEIGHT[p.engine] ?? 0.5) : full);
export const TICKET = 100000;
/** 28 Dec 2026, the sizing review (owner chose "As suggested"): the live tickets (₹25,000 Momentum, ₹50,000 Quality) cap the ₹50 lakh book near 20% in use.
 *  Risk-based sizing runs ON PAPER beside the live book from PAPER_SIZING.from for four weeks, and switches only on his yes. A pick's quantity is the rupees it
 *  may lose at its stop divided by the distance from the signal close to the stop, at most `maxPosition` rupees in one name, and a pick is refused when it
 *  would take the capital in use past `capital`. Replayed on the two months to 24 Dec it made about ₹5.8 lakh against ₹1.2 lakh, with rupee swings about
 *  ten times larger and most of the gain from Momentum, the engine that led in that market. The live book never uses it. */
export interface RiskSizing { from: string; risk: Record<string, number>; maxPosition: number; capital: number }
export const PAPER_SIZING: RiskSizing = { from: '2026-12-28', risk: { MOM: 20000, QLT: 10000 }, maxPosition: 500000, capital: 5_000_000 };
export interface AutoCfg { maxOpen: number; ticket: number; sizing?: RiskSizing }
export const DEFAULT_CFG: AutoCfg = { maxOpen: MAX_OPEN_NOW, ticket: TICKET };
export interface AutoPos { pick: LedgerPick; qty: number; takenAt: number }
export interface Refusal { pick: LedgerPick; why: string }
export type EventKind = 'taken' | 'refused' | 'entered' | 'closed' | 'skipped';
export interface LogEvent { day: string; kind: EventKind; sym: string; engine: string; text: string; id: string }
export interface AutoPlan { taken: AutoPos[]; refused: Refusal[]; log: LogEvent[] }

const ENGINE_ORDER: Record<string, number> = { MOM: 0, QLT: 1, LVT: 2, ST: 3 };
const inr0 = (v: number) => '₹' + Math.round(v).toLocaleString('en-IN');
const money = (v: number) => `${v < 0 ? '−' : '+'}${inr0(Math.abs(v))}`;

/** Does a position taken earlier still hold a slot on the night `day`? Open or not yet decided: yes. Closed: only if it closes AFTER that night. Skipped at the open: no. */
function holdsSlot(o: Outcome | undefined, day: string): boolean {
  if (!o || o.status === 'pending' || o.status === 'open') return true;
  if (o.status === 'closed') return !!o.exitDay && o.exitDay > day;
  return false;
}
/** Realised P&L of a closed position in rupees. The outcome's % is net of costs and slippage on the amount actually put in (entry times quantity). */
export const realised = (o: Outcome, qty: number): number | null => (o.status === 'closed' && typeof o.pct === 'number' && typeof o.entry === 'number' ? Math.round((o.pct / 100) * o.entry * qty * 100) / 100 : null);

export function planAutoBook(l: Ledger, cfg: AutoCfg = DEFAULT_CFG): AutoPlan {
  const taken: AutoPos[] = []; const refused: Refusal[] = []; const log: LogEvent[] = [];
  const oldReservations: { pick: LedgerPick; through: string }[] = [];
  const nights = [...new Set(l.picks.map((p) => p.asOf))].sort();
  for (const night of nights) {
    const picks = l.picks.filter((p) => p.asOf === night).sort((a, b) => b.score - a.score || (ENGINE_ORDER[a.engine] ?? 9) - (ENGINE_ORDER[b.engine] ?? 9) || a.sym.localeCompare(b.sym));
    for (const p of picks) {
      if (SHADOW_ENGINES.has(p.engine)) continue;   // item 0r: a shadow pick was never a book candidate; it is not refused, it is not considered
      const no = (why: string) => { refused.push({ pick: p, why }); log.push({ day: night, kind: 'refused', sym: p.sym, engine: p.engine, id: p.id, text: `Not taken: ${p.sym} (${p.engine}). ${why}` }); };
      if (RETIRED.has(p.engine)) continue;   // a retired engine is out of the book as if it never ran (Short-Term, 28 Dec 2026): not refused, not considered
      const voidWhy = l.voided?.[p.id];
      if (voidWhy) {
        const through = l.voidBookThrough?.[p.id];
        if (through) oldReservations.push({ pick: p, through });
        no(`Voided in the record: ${voidWhy}`); continue;
      }
      const timing = entryTiming(l, night);
      if (timing.state === 'waiting' || timing.state === 'missed') { no(timing.reason); continue; }
      const held = [...taken.filter((t) => holdsSlot(l.outcomes[t.pick.id], night)), ...oldReservations.filter((t) => night <= t.through)];
      if (held.some((t) => t.pick.sym === p.sym)) { no('The same name is already held.'); continue; }
      const sz = cfg.sizing && p.asOf >= cfg.sizing.from ? cfg.sizing : null;
      const ticket = ticketFor(p, cfg.ticket);
      const qty = sz ? (p.ref > p.stop && p.stop > 0 ? Math.floor(Math.min((sz.risk[p.engine] ?? 0) / (p.ref - p.stop), sz.maxPosition / p.ref)) : 0) : Math.floor(ticket / p.ref);
      if (!(p.ref > 0) || qty < 1) { no(sz ? 'No whole share fits the risk limit for this pick.' : `One share costs more than the ${inr0(ticket)} ticket.`); continue; }
      const cap = maxOpenFor(night, cfg); if (held.length >= cap) { no(`The book is full: ${cap} positions are running.`); continue; }
      if (bookRulesOf(p.asOf) === 'book-2' && p.sector && held.filter((t) => t.pick.sector === p.sector).length >= SECTOR_CAP) { no(`${SECTOR_CAP} positions are already running in ${p.sector}; the book holds no more than that in one sector.`); continue; }
      if (sz && held.reduce((a, t) => a + ('qty' in t ? t.qty * t.pick.ref : 0), 0) + qty * p.ref > sz.capital) { no(`It would take the capital in use past ${inr0(sz.capital)}.`); continue; }
      taken.push({ pick: p, qty, takenAt: timing.state === 'ready' ? timing.taken : takenAtFor(night) });
      log.push({ day: night, kind: 'taken', sym: p.sym, engine: p.engine, id: p.id, text: `Taken: ${p.sym} (${p.engine}), ${qty} shares, about ${inr0(qty * p.ref)} at the signal close of ${inr0(p.ref)}, stop ${inr0(p.stop)}. Enters at the next open.` });
    }
  }
  for (const t of taken) {
    const o = l.outcomes[t.pick.id]; if (!o) continue; const p = t.pick;
    if (o.status === 'skipped') log.push({ day: o.entryDay ?? p.asOf, kind: 'skipped', sym: p.sym, engine: p.engine, id: p.id, text: `Skipped at the open: ${p.sym}. ${(o.skipReason ?? 'The entry rule was not met').replace(/\.$/, '')}. No trade was opened.` });
    if ((o.status === 'open' || o.status === 'closed') && o.entryDay) log.push({ day: o.entryDay, kind: 'entered', sym: p.sym, engine: p.engine, id: p.id, text: `Entered: ${p.sym} (${p.engine}) at ${inr0(o.entry ?? 0)}.` });
    if (o.status === 'closed' && o.exitDay) { const pnl = realised(o, t.qty); log.push({ day: o.exitDay, kind: 'closed', sym: p.sym, engine: p.engine, id: p.id, text: `Closed: ${p.sym} (${p.engine}) at ${inr0(o.exit ?? 0)}. ${(o.reason ?? '').replace(/\.$/, '')}${o.reason ? '. ' : ''}${pnl != null ? `P&L ${money(pnl)}` : ''}${typeof o.r === 'number' ? `${pnl != null ? ', ' : ''}${o.r > 0 ? '+' : o.r < 0 ? '−' : ''}${Math.abs(o.r).toFixed(2)}R` : ''}.` }); }
  }
  const order: Record<EventKind, number> = { closed: 0, entered: 1, skipped: 2, taken: 3, refused: 4 };
  log.sort((a, b) => b.day.localeCompare(a.day) || order[a.kind] - order[b.kind] || a.sym.localeCompare(b.sym));
  return { taken, refused, log };
}

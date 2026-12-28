/** Trading styles and their profit-booking ladders. One place, so the book, the tracker, the ledger and the screen print the same rules.
 *
 *  A style is a holding period. Each has two targets measured in units of risk (R = fill minus stop). The 50-position limit is shared by all styles.
 *  Until NO_BOOKING_FROM (28 Dec 2026): at Target 1 half the shares are sold and the stop on the rest moves up to the fill price (break-even before costs). At Target 2 the rest is sold.
 *  The stop and the time limit still end whatever is left. These multiples are chosen, not tested: the back-test never used targets.
 *  Picks written on or after POLICY_FROM trade under them from the start. From TARGETS_BACKFILL_ON (1 Nov 2026) the same ladder is also applied, from the
 *  entry bar, to every earlier pick that has not finished (open or waiting to enter): it was filed under a stop-and-time-only rule, but a ladder that never ran for it
 *  left a crossed target unbooked. A finished (closed or skipped) outcome is never re-evaluated, so no result already in the record is rewritten. */
export type Style = 'short' | 'swing' | 'long';
export interface StyleDef { id: Style; label: string; sessions: string; t1: number; t2: number }
export const STYLES: StyleDef[] = [
  { id: 'short', label: 'Short term', sessions: 'up to 10 sessions', t1: 1, t2: 2 },
  { id: 'swing', label: 'Swing', sessions: '11 to 20 sessions', t1: 1.5, t2: 3 },
  { id: 'long', label: 'Long term', sessions: 'over 20 sessions', t1: 2, t2: 4 },
];
export const POLICY_FROM = '2026-10-27';
/** 28 Dec 2026, the owner approved the two-month plan ("move as per above plan"): profit booking is switched off. In the replay of both months,
 *  holding the whole position to the stop or the time limit did about 11% better than selling half at Target 1, for Momentum and Quality alike.
 *  Picks written from this data day on carry no targets (stored as null): the stop and the time limit end the trade. Picks written before keep the
 *  ladder they were filed and sealed with, so no open position's rules change after it entered and no result already in the record is rewritten.
 *  The old ladder keeps running on paper as the MOM-BOOK and QLT-BOOK shadows (ledger.ts), for comparison. */
export const NO_BOOKING_FROM = '2026-12-28';
export const bookingOff = (asOf: string) => asOf >= NO_BOOKING_FROM;
/** The date the ladder was extended to the picks filed before POLICY_FROM that were still open or waiting to enter. No multiple, engine rule or threshold changed on this date. */
export const TARGETS_BACKFILL_ON = '2026-11-01';
export const styleDef = (s: Style) => STYLES.find((x) => x.id === s)!;
/** By the pick's own holding period, so a new engine lands in the right style without a list to remember.
 *  The boundaries are the bands STYLES prints: each band contains exactly the horizons that map to it
 *  (the engines run 10, 20 and 60 sessions), so a rule's maximum hold can never fall outside its own band. */
export const styleOf = (horizon: number): Style => (horizon <= 10 ? 'short' : horizon <= 20 ? 'swing' : 'long');
export interface Targets { style: Style; t1R: number; t2R: number }
/** The ladder a pick trades under. Filed on or after POLICY_FROM: always. Filed before it: the backfill ladder while the position is unfinished,
 *  and null once it has finished (`final`), because a finished result keeps the stop-and-time rule it was closed under and is never re-evaluated. */
export function targetsFor(pick: { asOf: string; horizon: number; targets?: { t1R: number; t2R: number } | null }, final = false): Targets | null {
  if (pick.targets !== undefined) return pick.targets === null ? null : { style: styleOf(pick.horizon), ...pick.targets };
  if (pick.asOf < POLICY_FROM && final) return null;
  if (bookingOff(pick.asOf)) return null;
  const s = styleDef(styleOf(pick.horizon)); return { style: s.id, t1R: s.t1, t2R: s.t2 };
}
/** How the ladder relates to a pick: `filed` (live from the day it was written), `backfilled` (an earlier pick, still unfinished, traded under the ladder from its entry bar since TARGETS_BACKFILL_ON),
 *  or `reference` (an earlier pick that finished before the backfill: its levels are shown for orientation only and were never traded). */
export type TargetBasis = 'filed' | 'backfilled' | 'reference';
export const targetBasis = (pick: { asOf: string }, final = false): TargetBasis => (pick.asOf >= POLICY_FROM ? 'filed' : final ? 'reference' : 'backfilled');
export const REFERENCE_ONLY = 'reference only — predates target tracking';

/** THE definition of R and of the two target prices, used by the tracker that books them and by every screen that shows them, so a displayed level cannot differ from a booked one.
 *  R is the risk actually taken: the FILL (the entry) minus the stop. A target is the fill plus its multiple of R. (Before a position enters there is no fill; a level shown then is
 *  worked from the signal close instead and must say so: see levels.ts.) */
export function ladderPrices(entry: number, stop: number, t1R: number, t2R: number): { risk: number; t1: number; t2: number } {
  const r2 = (x: number) => Math.round(x * 100) / 100; const risk = entry - stop;
  return { risk, t1: r2(entry + t1R * risk), t2: r2(entry + t2R * risk) };
}

/** The Change Inbox's arithmetic (blueprint §8 Review, §7 W-02): what changed between the screen the
 *  feed compares against and this edition, computed once from the published rows — the same rows every
 *  other Alpha surface reads. Every change kind here is one the feed itself publishes the inputs for:
 *
 *   score   the feed's per-row delta.comp (its declared comparison lives in the feed's own `changes`
 *           block: compared_with + how many companies are new to the screen). The previous value is
 *           the published score minus the published change — the same arithmetic the dossier's
 *           evidence already states. A move under SCORE_FLOOR points is noise, not a change: the
 *           floor is the Desk's own (lib/desk/review.ts diffs snapshots at the same 5 points).
 *   move    the edition's day move (r1d) for rows actually measured on the edition's close — the
 *           Catalogue's editionDayMove rule, reused untouched — at or beyond MOVE_FLOOR percent.
 *   rsi     the feed's per-row delta.rsi: the previous RSI is the published RSI minus the published
 *           change, and a change counts only when it crosses a band edge of the dossier's published
 *           RSI state words (the heat bands below).
 *   entered a row the comparison screen did not contain has no delta and no rank move. The feed
 *           publishes the COUNT of such rows (changes.new); the names are listed only when the
 *           count of comparison-less rows equals it exactly — the derivation cross-checks itself
 *           against the feed's own number, and otherwise only the count is stated.
 *
 *   left    the feed's published departure record (changes.left): the names that were in the
 *           comparison screen and are absent from this edition, derived by the producer from the
 *           two editions it holds — never inferred here, because this edition's rows cannot say
 *           who is missing from them. Editions published before the record existed carry no
 *           `left`; it stays undeclared (leftCount null) and no exit is listed or counted.
 *  A figure the screen does not publish stays missing; a kind with no items renders its empty state. */
import { priceDay, type Screen, type ScreenRow } from '@askakshay/data';
import { editionDayMove } from './screener-price.ts';

export const SCORE_FLOOR = 5;
export const MOVE_FLOOR = 5;
export const GROUP_CAP = 10;

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const validSym = (r: ScreenRow) => /^[A-Za-z0-9&-]{1,20}$/.test(r.sym);
const nameOf = (r: ScreenRow) => String(r.name ?? r.sym).replace(/\s+(Ltd\.?|Limited)$/i, '');

type Delta = { comp?: unknown; rsi?: unknown };
const deltaOf = (r: ScreenRow): Delta | null => {
  const d = (r as { delta?: unknown }).delta;
  return d && typeof d === 'object' ? (d as Delta) : null;
};

/* The dossier's published RSI state words (company page: heatWord) — one band vocabulary for the
   family, so a state named here is the state the company's own page names. */
export type RsiBand = 'burning hot' | 'warm' | 'near neutral' | 'cool' | 'cold';
export function rsiBand(rsi: number): RsiBand {
  return rsi >= 70 ? 'burning hot' : rsi >= 55 ? 'warm' : rsi >= 45 ? 'near neutral' : rsi >= 30 ? 'cool' : 'cold';
}

export interface ScoreChange { sym: string; name: string; from: number; to: number; delta: number }
export interface BigMove { sym: string; name: string; move: number; price: number | null; close: string | null }
export interface RsiChange { sym: string; name: string; from: number; to: number; delta: number; fromBand: RsiBand; toBand: RsiBand }
export interface Entrant { sym: string; name: string; score: number | null; price: number | null }
export interface Departure { sym: string; name: string }

export interface EditionChanges {
  asOf: string | null;
  /** The comparison screen's date, as the feed itself declares it (changes.compared_with); null when the feed does not declare one. */
  comparedWith: string | null;
  /** Companies the feed says were in both screens (changes.moved); null when undeclared. */
  inBoth: number | null;
  /** Companies the feed counts as new to the screen (changes.new); null when undeclared. */
  newCount: number | null;
  screened: number;
  /** Every company carrying a published score change, material or not (the movers board's changedCount). */
  scorePublished: number;
  scoreChanges: ScoreChange[];
  scoreMaterial: number;
  bigMoves: BigMove[];
  bigMoveCount: number;
  rsiChanges: RsiChange[];
  rsiChangeCount: number;
  /** The new companies, named — only when the self-check in the header holds; otherwise empty and only newCount may be stated. */
  entrants: Entrant[];
  /** Companies the feed counts as having left the screen (changes.left length); null when the feed publishes no departure record for this comparison. */
  leftCount: number | null;
  /** The departed companies, named from the feed's own record, in the feed's order (previous rank, best first), capped at GROUP_CAP. */
  departures: Departure[];
}

export function editionChanges(s: Screen): EditionChanges {
  const rows = s.rows.filter(validSym);
  const asOf = priceDay(s.breadth?.as_of);
  const head = s as unknown as { changes?: { compared_with?: unknown; moved?: unknown; new?: unknown; left?: unknown } };
  const comparedWith = priceDay(head.changes?.compared_with);
  const inBoth = fin(head.changes?.moved) ? (head.changes!.moved as number) : null;
  const newCount = fin(head.changes?.new) ? (head.changes!.new as number) : null;

  /* The departure record: the feed's own list, validated entry by entry — a malformed entry is
     dropped, never repaired, and a non-list `left` means the record was not published. A listed
     name that is somehow present in this edition's rows is not a departure and is dropped too:
     the record and the rows must agree before a name is printed as gone. */
  const present = new Set(rows.map((r) => r.sym));
  const rawLeft = Array.isArray(head.changes?.left) ? (head.changes!.left as unknown[]) : null;
  const leftAll: Departure[] = [];
  if (rawLeft) {
    for (const e of rawLeft) {
      if (!e || typeof e !== 'object') continue;
      const { sym, name } = e as { sym?: unknown; name?: unknown };
      if (typeof sym !== 'string' || !/^[A-Za-z0-9&-]{1,20}$/.test(sym) || present.has(sym)) continue;
      leftAll.push({ sym, name: typeof name === 'string' && name ? nameOf({ sym, name } as ScreenRow) : sym });
    }
  }
  const leftCount = rawLeft ? leftAll.length : null;

  const scoreAll: ScoreChange[] = [];
  const rsiAll: RsiChange[] = [];
  const entrantCandidates: Entrant[] = [];
  for (const r of rows) {
    const d = deltaOf(r);
    const dc = d && fin(d.comp) ? (d.comp as number) : null;
    if (dc !== null && fin(r.comp)) scoreAll.push({ sym: r.sym, name: nameOf(r), from: (r.comp as number) - dc, to: r.comp as number, delta: dc });
    const dr = d && fin(d.rsi) ? (d.rsi as number) : null;
    if (dr !== null && fin(r.rsi)) {
      const from = (r.rsi as number) - dr;
      const fromBand = rsiBand(from), toBand = rsiBand(r.rsi as number);
      if (fromBand !== toBand) rsiAll.push({ sym: r.sym, name: nameOf(r), from, to: r.rsi as number, delta: dr, fromBand, toBand });
    }
    if (d === null && !fin((r as { rank_move?: unknown }).rank_move)) {
      entrantCandidates.push({ sym: r.sym, name: nameOf(r), score: fin(r.comp) ? (r.comp as number) : null, price: fin(r.price) ? (r.price as number) : null });
    }
  }
  const scoreChanges = scoreAll.filter((c) => Math.abs(c.delta) >= SCORE_FLOOR).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || (a.sym < b.sym ? -1 : 1));

  const moves: BigMove[] = [];
  for (const r of rows) {
    const mv = editionDayMove(r.r1d, priceDay(r.last_date), asOf, (r as { stale?: unknown }).stale === true);
    if (mv !== null && Math.abs(mv) >= MOVE_FLOOR) moves.push({ sym: r.sym, name: nameOf(r), move: mv, price: fin(r.price) ? (r.price as number) : null, close: priceDay(r.last_date) });
  }
  moves.sort((a, b) => Math.abs(b.move) - Math.abs(a.move) || (a.sym < b.sym ? -1 : 1));
  rsiAll.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || (a.sym < b.sym ? -1 : 1));

  return {
    asOf, comparedWith, inBoth, newCount,
    screened: rows.length,
    scorePublished: scoreAll.length,
    scoreChanges: scoreChanges.slice(0, GROUP_CAP),
    scoreMaterial: scoreChanges.length,
    bigMoves: moves.slice(0, GROUP_CAP),
    bigMoveCount: moves.length,
    rsiChanges: rsiAll.slice(0, GROUP_CAP),
    rsiChangeCount: rsiAll.length,
    entrants: newCount !== null && entrantCandidates.length === newCount ? entrantCandidates.sort((a, b) => (a.sym < b.sym ? -1 : 1)) : [],
    leftCount,
    departures: leftAll.slice(0, GROUP_CAP),
  };
}

/** The followed companies' slice of the same edition changes, for the personal layer: it reads the
 *  lite feed's rows (the Desk's feed, extended with the published change columns), never a second
 *  computation. `lite` rows are the /data/screen-lite.json arrays: index 9 comp, 20 delta_comp,
 *  21 rsi, 22 delta_rsi, 5 the edition day move (already edition-checked by the endpoint). */
export interface LiteChange { sym: string; kind: 'score' | 'move' | 'rsi'; text: string; strength: number }
/** `since` is the caller's own dating phrase for the comparison screen (e.g. "the screen of
 *  28 Nov 2026"); without one the family's fallback wording stands ("the previous screen"). */
export function liteChanges(row: readonly unknown[], since: string | null): LiteChange[] {
  const out: LiteChange[] = [];
  const comp = fin(row[9]) ? (row[9] as number) : null;
  const dc = fin(row[20]) ? (row[20] as number) : null;
  if (comp !== null && dc !== null && Math.abs(dc) >= SCORE_FLOOR) {
    out.push({ sym: String(row[0]), kind: 'score', strength: Math.abs(dc), text: `score ${dc > 0 ? 'rose' : 'fell'} ${Math.abs(dc).toFixed(1)} to ${comp.toFixed(1)} since ${since ?? 'the previous screen'}` });
  }
  const mv = fin(row[5]) ? (row[5] as number) : null;
  if (mv !== null && Math.abs(mv) >= MOVE_FLOOR) {
    out.push({ sym: String(row[0]), kind: 'move', strength: Math.abs(mv), text: `moved ${mv > 0 ? '+' : '−'}${Math.abs(mv).toFixed(1)}% on the day` });
  }
  const rsi = fin(row[21]) ? (row[21] as number) : null;
  const dr = fin(row[22]) ? (row[22] as number) : null;
  if (rsi !== null && dr !== null) {
    const from = rsi - dr, fb = rsiBand(from), tb = rsiBand(rsi);
    if (fb !== tb) out.push({ sym: String(row[0]), kind: 'rsi', strength: Math.abs(dr), text: `RSI state ${fb} → ${tb} (${from.toFixed(1)} → ${rsi.toFixed(1)})` });
  }
  return out;
}

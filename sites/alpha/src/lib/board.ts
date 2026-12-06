/** The Board's arithmetic: the twenty highest published scores of the edition, in the screen's own
 *  order. The composite (`comp`) and its four parts (Quality, Growth, Value, Trend) are the screen's
 *  published figures, read exactly as the company pages read them; the ranking is by the composite
 *  alone, ties broken by symbol so the wall is stable between builds of the same edition. A company
 *  with no published composite has no card, and a part the screen does not publish stays missing —
 *  the card says what the edition did publish rather than inventing a description of the business.
 *  The card also carries the row's published price (with its own date, named through the family's
 *  one basis helper) and the edition-dated day move — the Catalogue's rule (editionDayMove): a move
 *  is the edition's only when the row's price is dated to the edition's own close and unflagged;
 *  any other row's move is not the edition's to show, so the card shows none. */
import { priceDay, type Screen, type ScreenRow } from '@askakshay/data';
import { editionDayMove, screenPriceBasis } from './screener-price.ts';

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const validSym = (r: ScreenRow) => /^[A-Za-z0-9&-]{1,20}$/.test(r.sym);
const sectorOf = (r: ScreenRow) => (typeof r.sector === 'string' && r.sector.trim() ? r.sector.trim() : 'Unclassified');

/** The score's parts, in the order the Catalogue's standfirst names them. */
export const PARTS = [['Quality', 'q'], ['Growth', 'g'], ['Value', 'v'], ['Trend', 'tech']] as const;

export interface BoardCard {
  sym: string; name: string | null; sector: string; comp: number; rank: number; scored: number;
  lead: { label: string; value: number } | null; partsPublished: boolean;
  /** Every published part, in PARTS order — the card's parts strip draws exactly these. */
  parts: { label: string; value: number }[];
  /** The published screen price and its basis sentence (screenPriceBasis), or null when unpublished. */
  price: number | null; priceBasis: string | null;
  /** The edition-dated day move in percent, or null when the edition did not measure this row at its close. */
  move: number | null;
}

export function boardCards(s: Screen, n = 20): BoardCard[] {
  const scored = s.rows.filter((r) => validSym(r) && fin(r.comp));
  const ordered = [...scored].sort((a, b) => (b.comp as number) - (a.comp as number) || a.sym.localeCompare(b.sym));
  const editionDay = priceDay(s.breadth?.as_of);
  return ordered.slice(0, n).map((r, i) => {
    const parts = PARTS.map(([label, k]) => ({ label, value: r[k] })).filter((p) => fin(p.value)) as { label: string; value: number }[];
    const lead = parts.length ? parts.reduce((a, b) => (b.value > a.value ? b : a)) : null;
    const close = priceDay(r.last_date);
    return {
      sym: r.sym,
      name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : null,
      sector: sectorOf(r),
      comp: r.comp as number,
      rank: i + 1,
      scored: scored.length,
      lead,
      partsPublished: parts.length === PARTS.length,
      parts,
      price: fin(r.price) ? (r.price as number) : null,
      priceBasis: fin(r.price) ? screenPriceBasis(close, editionDay, r.stale === true) : null,
      move: editionDayMove(r.r1d, close, editionDay, r.stale === true),
    };
  });
}

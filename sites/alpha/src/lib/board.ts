/** The Board's arithmetic: the twenty highest published scores of the edition, in the screen's own
 *  order. The composite (`comp`) and its four parts (Quality, Growth, Value, Trend) are the screen's
 *  published figures, read exactly as the company pages read them; the ranking is by the composite
 *  alone, ties broken by symbol so the wall is stable between builds of the same edition. A company
 *  with no published composite has no card, and a part the screen does not publish stays missing —
 *  the card's line says so rather than inventing a description of the business. */
import type { Screen, ScreenRow } from '@askakshay/data';

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const validSym = (r: ScreenRow) => /^[A-Za-z0-9&-]{1,20}$/.test(r.sym);
const sectorOf = (r: ScreenRow) => (typeof r.sector === 'string' && r.sector.trim() ? r.sector.trim() : 'Unclassified');

/** The score's parts, in the order the Catalogue's standfirst names them. */
export const PARTS = [['Quality', 'q'], ['Growth', 'g'], ['Value', 'v'], ['Trend', 'tech']] as const;

export interface BoardCard {
  sym: string; name: string | null; sector: string; comp: number; rank: number; scored: number;
  lead: { label: string; value: number } | null; partsPublished: boolean;
}

export function boardCards(s: Screen, n = 20): BoardCard[] {
  const scored = s.rows.filter((r) => validSym(r) && fin(r.comp));
  const ordered = [...scored].sort((a, b) => (b.comp as number) - (a.comp as number) || a.sym.localeCompare(b.sym));
  return ordered.slice(0, n).map((r, i) => {
    const parts = PARTS.map(([label, k]) => ({ label, value: r[k] })).filter((p) => fin(p.value)) as { label: string; value: number }[];
    const lead = parts.length ? parts.reduce((a, b) => (b.value > a.value ? b : a)) : null;
    return {
      sym: r.sym,
      name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : null,
      sector: sectorOf(r),
      comp: r.comp as number,
      rank: i + 1,
      scored: scored.length,
      lead,
      partsPublished: parts.length === PARTS.length,
    };
  });
}

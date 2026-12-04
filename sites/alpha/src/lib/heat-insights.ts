/** The smarter map's derivations. Everything here is computed from the close snapshot's own
 *  published fields — the day change, the distance from the 52-week high, RSI 14, the price
 *  against its published 200-day average, and the published market value — and nothing else.
 *  A company the screen did not publish a figure for is left out of that figure's maths; no
 *  value is estimated, carried over from another date, or borrowed from the live quote layer.
 *  These are descriptions of one close, stated with their rules on the face — not signals. */
import type { HeatRow } from './heat-map.ts';

const fin = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n);
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export interface SectorRollup {
  sector: string; n: number; dated: number;
  medianMove: number | null; above200Pct: number | null; above200N: number;
  up: number; down: number;
}

/** Sectors first: for each sector in scope, how many companies it holds, the median day move of
 *  those dated to this close, and what share of the companies with a published 200-day position
 *  sit above that average. Ordered strongest median first so the strip reads as a ranking. */
export function sectorRollups(rows: readonly HeatRow[]): SectorRollup[] {
  const bySector = new Map<string, HeatRow[]>();
  for (const r of rows) { const a = bySector.get(r[2]) ?? []; a.push(r); bySector.set(r[2], a); }
  const out: SectorRollup[] = [];
  for (const [sector, rs] of bySector) {
    const moves = rs.map((r) => r[5]).filter(fin);
    const positions = rs.map((r) => r[10]).filter(fin);
    out.push({
      sector, n: rs.length, dated: moves.length,
      medianMove: median(moves),
      above200Pct: positions.length ? positions.filter((d) => d > 0).length * 100 / positions.length : null,
      above200N: positions.length,
      up: moves.filter((m) => m > 0).length, down: moves.filter((m) => m < 0).length,
    });
  }
  return out.sort((a, b) => (b.medianMove ?? -Infinity) - (a.medianMove ?? -Infinity) || a.sector.localeCompare(b.sector));
}

export type DivergenceKind = 'bounce' | 'oversold-holding' | 'hot-at-high' | 'washed-out';
export interface Divergence { kind: DivergenceKind; label: string; rule: string; count: number; names: { row: HeatRow }[] }

/* The disagreement patterns: two published figures that usually travel together pointing
   opposite ways at this close. The thresholds are fixed and printed in each rule line, so a
   reader can re-derive every name by hand from the snapshot. Names are capped at six per
   pattern, largest published market value first; the count always states the full match. */
const DIVERGENCE_RULES: { kind: DivergenceKind; label: string; rule: string; test: (r: HeatRow) => boolean }[] = [
  { kind: 'bounce', label: 'Bouncing inside a downtrend', rule: 'Up at least 1% at this close, yet still 20% or more below its 52-week high.',
    test: (r) => fin(r[5]) && r[5] >= 1 && fin(r[8]) && r[8] <= -20 },
  { kind: 'oversold-holding', label: 'Oversold, but holding its trend', rule: 'RSI 14 of 30 or under, yet the price still sits above its 200-day average.',
    test: (r) => fin(r[9]) && r[9] <= 30 && fin(r[10]) && r[10] > 0 },
  { kind: 'hot-at-high', label: 'Running hot at the high', rule: 'RSI 14 of 70 or over, within 2% of its 52-week high.',
    test: (r) => fin(r[9]) && r[9] >= 70 && fin(r[8]) && r[8] >= -2 },
  { kind: 'washed-out', label: 'Falling, and already oversold', rule: 'Down at least 2% at this close, with RSI 14 already 30 or under.',
    test: (r) => fin(r[5]) && r[5] <= -2 && fin(r[9]) && r[9] <= 30 },
];
export const DIVERGENCE_NAME_CAP = 6;

export function divergences(rows: readonly HeatRow[]): Divergence[] {
  const out: Divergence[] = [];
  for (const { kind, label, rule, test } of DIVERGENCE_RULES) {
    const matches = rows.filter(test).sort((a, b) => b[4] - a[4] || a[0].localeCompare(b[0]));
    if (matches.length) out.push({ kind, label, rule, count: matches.length, names: matches.slice(0, DIVERGENCE_NAME_CAP).map((row) => ({ row })) });
  }
  return out;
}

export type ExtremeKind = 'gainers' | 'losers' | 'oversold' | 'overbought' | 'near-high';
export const EXTREME_KINDS: { key: ExtremeKind; label: string; figure: string }[] = [
  { key: 'gainers', label: 'Top gainers', figure: 'day change' },
  { key: 'losers', label: 'Top fallers', figure: 'day change' },
  { key: 'oversold', label: 'Most oversold', figure: 'RSI 14' },
  { key: 'overbought', label: 'Most overbought', figure: 'RSI 14' },
  { key: 'near-high', label: 'Nearest their highs', figure: 'distance from the 52-week high' },
];
const EXTREME_FIELD: Record<ExtremeKind, { idx: 5 | 8 | 9; dir: 1 | -1 }> = {
  gainers: { idx: 5, dir: -1 }, losers: { idx: 5, dir: 1 },
  oversold: { idx: 9, dir: 1 }, overbought: { idx: 9, dir: -1 }, 'near-high': { idx: 8, dir: -1 },
};

/** One extreme list: the companies at one end of one published figure, ties broken by the
 *  larger published market value, then the symbol — the map's own ordering grammar. */
export function extremes(rows: readonly HeatRow[], kind: ExtremeKind, limit = 5): { row: HeatRow; value: number }[] {
  const { idx, dir } = EXTREME_FIELD[kind];
  return rows.filter((r) => fin(r[idx]))
    .sort((a, b) => dir * ((a[idx] as number) - (b[idx] as number)) || b[4] - a[4] || a[0].localeCompare(b[0]))
    .slice(0, limit).map((row) => ({ row, value: row[idx] as number }));
}

export interface SectorContext { rank: number; of: number; sector: string; median: number | null }

/** Where one company stands inside its own sector at this close: its rank by the day move
 *  among the sector's dated companies (a tie shares the better rank), and the sector median.
 *  Null when the company has no published day move — no rank is invented for it. */
export function sectorContext(rows: readonly HeatRow[], sym: string): SectorContext | null {
  const self = rows.find((r) => r[0] === sym);
  if (!self || !fin(self[5])) return null;
  const peers = rows.filter((r) => r[2] === self[2] && fin(r[5]));
  const rank = 1 + peers.filter((r) => (r[5] as number) > (self[5] as number)).length;
  return { rank, of: peers.length, sector: self[2], median: median(peers.map((r) => r[5] as number)) };
}

/* A price move read against the stock itself and its sector (21 Dec 2026, owner: "anyone can see a percentage change; make it
   smart"). Two plain facts, never a forecast or a cause:
   - size: the move against the stock's own average true range (the screen's atr_pct, its usual daily range);
   - sector: the move against the median move of its sector at the same close. Only at the close: a live quote is never
     compared with closing sector figures, so during a session the sector part is left out, not guessed. */
export type SectorMove = { name: string; median: number; n: number };

export function moveContext(move: number | null | undefined, atrPct: number | null | undefined, sector: SectorMove | null, live: boolean): string[] {
  const out: string[] = [];
  if (typeof move !== 'number' || !Number.isFinite(move)) return out;
  const a = typeof atrPct === 'number' && Number.isFinite(atrPct) && atrPct > 0 ? atrPct : null;
  const size = Math.abs(move);
  if (a !== null) out.push(size >= 1.5 * a ? `${(size / a).toFixed(1)}× its usual daily range` : size < 0.5 * a ? 'a quiet day for this stock' : 'a usual-sized move for this stock');
  if (!live && sector && sector.n >= 5 && Number.isFinite(sector.median)) {
    const sm = `${sector.median > 0 ? '+' : sector.median < 0 ? '−' : ''}${Math.abs(sector.median).toFixed(1)}%`;
    const near = Math.abs(move - sector.median) <= Math.max(0.5, (a ?? 0) * 0.4);
    out.push(near ? `in line with ${sector.name} (median ${sm})` : `${sector.name} median ${sm}, so mostly the stock's own move`);
  }
  return out;
}

/** Median close-to-close move per sector, from the published screen; sectors with fewer than five priced names are left out. */
export function sectorMedians(rows: { sector?: string | null; r1d?: number | null }[]): Map<string, SectorMove> {
  const g = new Map<string, number[]>();
  for (const r of rows) if (r.sector && typeof r.r1d === 'number' && Number.isFinite(r.r1d)) (g.get(r.sector) ?? g.set(r.sector, []).get(r.sector)!).push(r.r1d);
  const out = new Map<string, SectorMove>();
  for (const [name, a] of g) {
    if (a.length < 5) continue;
    a.sort((x, y) => x - y); const m = a.length >> 1;
    out.set(name, { name, n: a.length, median: a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2 });
  }
  return out;
}

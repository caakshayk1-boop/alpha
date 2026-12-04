/* The spread of results, per engine (Batch 3, item 15, 5 Dec 2026): the Record's book-wide bins
 * (glassbook's EDGES) counted for one engine's closed positions at a time. The edges and labels are the
 * scoreboard's own, copied once here so a per-engine bar can never describe a different bucket than the
 * Record's — if glassbook's edges ever change, this list and its test change with them. Pure counting:
 * every value counted here is a closed lifecycle's published net R, already listed in the Record. */
export const R_BIN_EDGES: [string, number | null, number | null][] = [
  ['−1R or worse', null, -1], ['−1R to −0.5R', -1, -0.5], ['−0.5R to 0', -0.5, 0],
  ['0 to +0.5R', 0, 0.5], ['+0.5R to +1R', 0.5, 1], ['+1R to +2R', 1, 2], ['+2R or better', 2, null],
];

export interface RBin { label: string; lo: number | null; hi: number | null; n: number }

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function binRs(values: readonly unknown[]): RBin[] {
  const rs = values.filter(finite);
  return R_BIN_EDGES.map(([label, lo, hi]) => ({
    label, lo, hi,
    n: rs.filter((v) => (lo == null || v >= lo) && (hi == null || v < hi)).length,
  }));
}

export interface EngineDistribution { engine: string; n: number; bins: RBin[] }

/** Closed, engine-owned lifecycles with a recorded net R, grouped by engine — the same population the
 *  engines wall's curves are drawn from (owner 'engine', state 'closed', numeric r). */
export function distributionsOf(
  lifecycles: readonly { owner: string; state: string; engine: string; r: unknown }[],
  engines: readonly string[],
): EngineDistribution[] {
  return engines.map((engine) => {
    const values = lifecycles
      .filter((x) => x.owner === 'engine' && x.state === 'closed' && x.engine === engine)
      .map((x) => x.r);
    return { engine, n: values.filter(finite).length, bins: binRs(values) };
  });
}

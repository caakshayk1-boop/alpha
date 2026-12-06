/* Phase 4 depth on the Guardrail Board (DESIGN.md §8.4 addendum): the paper book's own
   concentration, and the order its own policy arithmetic implies for its next deployments.
   Pure — no ledger, no DOM: the facts layer (lib/guardrail-facts.ts) passes the published open
   positions in, each with the capital it has deployed (shares still open × its filed entry,
   the same shares the risk card counts), and the book policy (the auto-book's ticket and its
   engine weights) is passed in beside them. A figure that cannot be measured from what is
   published stays null here and is stated as not measurable on the page — never estimated.
   Everything here is the paper book's own state and policy, in the third person; nothing in
   this module knows anything about a visitor. */

export interface ConcentrationPosition {
  sym: string;
  engine: string;
  /** Capital deployed in this position: shares still open × filed entry. Null = not on file. */
  deployedInr: number | null;
  /** The sector the ledger publishes for the pick, or null when it publishes none. */
  sector?: string | null;
}

export interface EngineConcentration {
  engine: string;
  count: number;
  measured: number;
  /** Share of all open positions, in percent — a count, always measurable. */
  countSharePct: number | null;
  /** This engine's deployed capital; null when any of its positions is unmeasured. */
  deployedInr: number | null;
  /** Share of all deployed capital, in percent; null unless the whole book is measured. */
  deployedSharePct: number | null;
}

export interface SectorConcentration {
  sector: string;
  count: number;
  deployedInr: number | null;
  deployedSharePct: number | null;
}

export interface Concentration {
  empty: boolean;
  totalPositions: number;
  measuredPositions: number;
  /** True when every open position's deployed capital is on file. */
  complete: boolean;
  /** Symbols whose deployed capital is not on file. */
  missing: string[];
  /** All deployed capital; published only when complete, otherwise null (withheld). */
  totalDeployedInr: number | null;
  byEngine: EngineConcentration[];
  /** The largest single position by deployed capital, or null when none is measured. */
  largest: { sym: string; engine: string; deployedInr: number } | null;
  /** The largest position's share of deployed capital; null unless the book is complete. */
  largestSharePct: number | null;
  /** By sector, or null when the ledger publishes no sector for some open position. */
  bySector: SectorConcentration[] | null;
  sectorMissing: string[];
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const share = (part: number, whole: number) => (whole > 0 ? r2((part / whole) * 100) : null);

export function concentration(positions: readonly ConcentrationPosition[]): Concentration {
  const total = positions.length;
  const measured = positions.filter((p) => p.deployedInr != null);
  const complete = total > 0 && measured.length === total;
  const totalDeployed = complete ? r2(measured.reduce((a, p) => a + p.deployedInr!, 0)) : null;

  const engineIds = [...new Set(positions.map((p) => p.engine))].sort();
  const byEngine: EngineConcentration[] = engineIds.map((engine) => {
    const rows = positions.filter((p) => p.engine === engine);
    const m = rows.filter((p) => p.deployedInr != null);
    const deployed = m.length === rows.length && rows.length > 0 ? r2(m.reduce((a, p) => a + p.deployedInr!, 0)) : null;
    return {
      engine,
      count: rows.length,
      measured: m.length,
      countSharePct: share(rows.length, total),
      deployedInr: deployed,
      deployedSharePct: deployed != null && totalDeployed != null ? share(deployed, totalDeployed) : null,
    };
  });

  const largest = measured.length
    ? measured.reduce((a, b) => (b.deployedInr! > a.deployedInr! ? b : a))
    : null;

  const sectorMissing = positions.filter((p) => !p.sector).map((p) => p.sym);
  let bySector: SectorConcentration[] | null = null;
  if (total > 0 && sectorMissing.length === 0) {
    const sectors = [...new Set(positions.map((p) => p.sector!))].sort();
    bySector = sectors.map((sector) => {
      const rows = positions.filter((p) => p.sector === sector);
      const m = rows.filter((p) => p.deployedInr != null);
      const deployed = m.length === rows.length ? r2(m.reduce((a, p) => a + p.deployedInr!, 0)) : null;
      return {
        sector,
        count: rows.length,
        deployedInr: deployed,
        deployedSharePct: deployed != null && totalDeployed != null ? share(deployed, totalDeployed) : null,
      };
    }).sort((a, b) => (b.deployedInr ?? -1) - (a.deployedInr ?? -1) || a.sector.localeCompare(b.sector));
  }

  return {
    empty: total === 0,
    totalPositions: total,
    measuredPositions: measured.length,
    complete,
    missing: positions.filter((p) => p.deployedInr == null).map((p) => p.sym),
    totalDeployedInr: totalDeployed,
    byEngine,
    largest: largest ? { sym: largest.sym, engine: largest.engine, deployedInr: largest.deployedInr! } : null,
    largestSharePct: largest && totalDeployed != null ? share(largest.deployedInr!, totalDeployed) : null,
    bySector,
    sectorMissing,
  };
}

/* ── The capital deployment queue ─────────────────────────────────────────────────────────── */

export interface BookPolicy {
  /** The book's full ticket, in rupees (the auto-book's TICKET). */
  ticketInr: number;
  /** The book's target weights per engine (the auto-book's TICKET_WEIGHT). */
  weights: Readonly<Record<string, number>>;
}

export interface DeploymentLine {
  engine: string;
  weight: number;
  /** This engine's target share of the capital currently deployed, in percent. */
  targetWeightPct: number;
  deployedInr: number;
  deployedSharePct: number;
  /** The capital this engine would hold at its target weight, on the current total. */
  targetInr: number;
  /** Target minus deployed, in rupees; positive means below target. */
  gapInr: number;
  /** The same gap in percentage points of deployed capital. */
  gapPctPoints: number;
  /** One deployment for this engine deploys this much: its weight of one full ticket. */
  allocationPerTicketInr: number;
  /** The gap in units of that engine's own per-ticket allocation; 0 when not below target. */
  ticketUnits: number;
  /** True when another engine stands below target by exactly the same gap. */
  tied: boolean;
}

export interface DeploymentQueue {
  /** False when the published state cannot order the queue — the page states why. */
  determinate: boolean;
  reason: string | null;
  totalDeployedInr: number | null;
  /** Every policy engine's line, in the queue's order (furthest below target first). */
  lines: DeploymentLine[];
  /** Only the engines below target, in order — the queue itself. Empty when none is below. */
  queue: DeploymentLine[];
}

/** The policy's own arithmetic, on the book as published: each engine's target is its weight
    of the capital currently deployed; the queue is the engines below that target, furthest
    below first. Ties keep the same gap and are ordered by engine id, so the order is
    deterministic and the tie is printed, never hidden. An empty book has no deployed
    capital to take shares of, and an incompletely measured book has no honest total —
    both make the queue indeterminate, and the reason says which. */
export function deploymentQueue(c: Concentration, policy: BookPolicy): DeploymentQueue {
  if (c.empty) {
    return { determinate: false, reason: 'The book holds no open positions at this close, so no capital is deployed and the policy weights have nothing to be shares of.', totalDeployedInr: null, lines: [], queue: [] };
  }
  if (!c.complete || c.totalDeployedInr == null) {
    return { determinate: false, reason: `The deployed capital of ${c.missing.join(', ') || 'an open position'} is not on file, so the book's total deployed capital — the figure every target is a share of — cannot be added up honestly.`, totalDeployedInr: null, lines: [], queue: [] };
  }
  const total = c.totalDeployedInr;
  const deployedOf = new Map(c.byEngine.map((e) => [e.engine, e.deployedInr ?? 0]));
  const lines: DeploymentLine[] = Object.entries(policy.weights).map(([engine, weight]) => {
    const deployed = deployedOf.get(engine) ?? 0;
    const target = r2(total * weight);
    const gap = r2(target - deployed);
    const allocation = r2(policy.ticketInr * weight);
    return {
      engine,
      weight,
      targetWeightPct: r2(weight * 100),
      deployedInr: deployed,
      deployedSharePct: share(deployed, total) ?? 0,
      targetInr: target,
      gapInr: gap,
      gapPctPoints: r2(weight * 100 - (share(deployed, total) ?? 0)),
      allocationPerTicketInr: allocation,
      ticketUnits: gap > 0 && allocation > 0 ? r2(gap / allocation) : 0,
      tied: false,
    };
  });
  for (const line of lines) line.tied = lines.some((o) => o !== line && o.gapInr > 0 && o.gapInr === line.gapInr);
  lines.sort((a, b) => b.gapInr - a.gapInr || a.engine.localeCompare(b.engine));
  return { determinate: true, reason: null, totalDeployedInr: total, lines, queue: lines.filter((l) => l.gapInr > 0) };
}

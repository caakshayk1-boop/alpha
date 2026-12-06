/* The book facts the Guardrail Board judges against, and the Monthly Review's figures — every one a
   selection or a sum of what the Book and the Record already publish, computed from the same ledger
   pieces through Tripwire's own modules. Nothing is re-derived from prices: an open position's risk
   is its filed entry, its written stop and its shares still open (the Book's own ladder); a close's
   rupee value is autobook's realised(), the very function lib/paper-pnl.ts totals for the Record.
   A figure that cannot be measured from what is on file stays null, and the surface says so. */
import { realised, TICKET, TICKET_WEIGHT } from '@tw/autobook.ts';
import { concentration, deploymentQueue, type Concentration, type DeploymentQueue } from './concentration.ts';
import { SHADOW_ENGINES } from '@tw/ledger.ts';
import { targetsFor } from '@tw/exits.ts';
import { outcomeView } from '@tw/positionstate.ts';
import { ENGINES } from '@tw/quant.ts';
import { tw } from './load.ts';
import { pnlCalendar, closeExtremes, type ConsoleClose } from './record-console.ts';
import type { BookFacts, CloseFact, DayFact, OpenPositionFact } from './guardrails.ts';

const r2 = (v: number) => Math.round(v * 100) / 100;
export const engineName = (id: string) => ENGINES.find((e) => e.id === id)?.name ?? id;

type Outcome = { status: string; entry?: number; entryDay?: string; pct?: number; reason?: string; t1Hit?: boolean };

const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

/** Per-exit rupee values for every closed book position, keyed by pick id — paper-pnl's own basis. */
function exitValues() {
  const { L, plan } = tw();
  const taken = new Map(plan.taken.map((t) => [t.pick.id, t]));
  const out = new Map<string, number | null>();
  for (const t of plan.taken) out.set(t.pick.id, realised(L.outcomes[t.pick.id] as Outcome, t.qty));
  return { taken, out };
}

export function bookFacts(): BookFacts {
  const { L, lv } = tw();
  const asOf = L.days.at(-1)?.asOf ?? '';
  const pickOf = new Map(L.picks.map((p) => [p.id, p]));
  const outcomes = L.outcomes as Record<string, Outcome>;
  const { taken, out: exitInr } = exitValues();
  const book = lv.lifecycles.filter((x) => x.owner === 'engine');

  /* Open positions and their filed risk: shares still open × (entry − written stop). */
  const openPositions: OpenPositionFact[] = [];
  const riskMissing: string[] = [];
  for (const x of book.filter((p) => p.state === 'open')) {
    const p = pickOf.get(x.pickId)!;
    const o = outcomes[x.pickId] ?? ({} as Outcome);
    const t = taken.get(x.pickId);
    const detail = t ? outcomeView({ ...t.pick, qty: t.qty, takenAt: t.takenAt, targets: targetsFor(t.pick) }, L.outcomes[x.pickId]) : undefined;
    const qty = detail?.ladder?.qtyLeft ?? (o.t1Hit ? null : t?.qty ?? null);
    const risk = qty != null && typeof o.entry === 'number' && typeof p.stop === 'number' && o.entry > p.stop
      ? r2(qty * (o.entry - p.stop)) : null;
    if (risk == null) riskMissing.push(x.sym);
    /* Deployed capital for the Phase 4 depth sections: the same shares still open, at the filed
       entry — null when either is not on file, so the X-Ray withholds instead of estimating. */
    const deployed = qty != null && typeof o.entry === 'number' ? r2(qty * o.entry) : null;
    openPositions.push({ sym: x.sym, engine: x.engine, entryDay: o.entryDay ?? null, riskInr: risk, deployedInr: deployed, sector: p.sector ?? null });
  }
  const measured = openPositions.filter((p) => p.riskInr != null);
  const largestRisk = measured.length
    ? measured.reduce((a, b) => (b.riskInr! > a.riskInr! ? b : a))
    : null;

  /* Closes by exit day, in R (the Record table's own column) and in rupees (realised()). */
  const closes = book.filter((x) => x.state === 'closed' && typeof x.r === 'number' && x.exitDay);
  const byDay = new Map<string, CloseFact[]>();
  for (const x of closes) {
    const rows = byDay.get(x.exitDay!) ?? [];
    rows.push({ sym: x.sym, engine: x.engine, r: x.r!, inr: exitInr.get(x.pickId) ?? null });
    byDay.set(x.exitDay!, rows);
  }
  const dayFact = (day: string): DayFact => {
    const rows = byDay.get(day) ?? [];
    const inr = rows.length === 0 ? 0 : rows.every((c) => c.inr != null) ? r2(rows.reduce((a, c) => a + c.inr!, 0)) : null;
    return { day, inr, r: r2(rows.reduce((a, c) => a + c.r, 0)), closes: rows };
  };

  const weekFrom = mondayOf(asOf);
  const weekDays = L.days.map((d) => d.asOf).filter((d) => d >= weekFrom && d <= asOf);
  const week = weekDays.map(dayFact);
  const weekInr = week.every((d) => d.inr != null) ? r2(week.reduce((a, d) => a + d.inr!, 0)) : null;

  return {
    asOf,
    openCount: openPositions.length,
    openPositions,
    riskComplete: riskMissing.length === 0,
    riskMissing,
    largestRisk,
    totalOpenRiskInr: riskMissing.length === 0 ? r2(openPositions.reduce((a, p) => a + (p.riskInr ?? 0), 0)) : null,
    lastDay: dayFact(asOf),
    weekFrom,
    week,
    weekInr,
    weekR: r2(week.reduce((a, d) => a + d.r, 0)),
  };
}

/* ── Phase 4 depth: the book's concentration and its policy's deployment queue ──────────────
   Both are built from the same open positions bookFacts() measures, and the queue from the
   auto-book's own policy constants (TICKET, TICKET_WEIGHT), imported from the book's module —
   the site states the policy, it does not invent one. The maths is lib/concentration.ts. */
export interface BookDepth { asOf: string; concentration: Concentration; queue: DeploymentQueue; ticketInr: number; weights: Record<string, number> }

export function bookDepth(): BookDepth {
  const f = bookFacts();
  const c = concentration(f.openPositions);
  return { asOf: f.asOf, concentration: c, queue: deploymentQueue(c, { ticketInr: TICKET, weights: TICKET_WEIGHT }), ticketInr: TICKET, weights: { ...TICKET_WEIGHT } };
}

/* ── The Monthly Review ─────────────────────────────────────────────────────────────────────── */

export interface MonthEngineLine { engine: string; name: string; closes: number; netR: number }
export interface MonthReview {
  key: string; label: string; asOf: string;
  closes: number; netR: number;
  byEngine: MonthEngineLine[];
  best: (ConsoleClose & { reason: string | null }) | null;
  worst: (ConsoleClose & { reason: string | null }) | null;
  stopOuts: { sym: string; engine: string; exitDay: string; r: number }[];
  targetFirst: number;
  reentries: { sym: string; engine: string; exitDay: string; r: number }[];
  rows: (ConsoleClose & { reason: string | null; t1: boolean })[];
}

/** The current month — the month of the ledger's last recorded day — from the same closes the
    Record's P&L calendar counts (engine-owned, closed, net R on file, shadow engines kept out,
    as the calendar keeps them out). The month's net R and close count are the calendar's own
    printed figures, taken from pnlCalendar itself so the two can never drift apart. */
export function monthReview(): MonthReview {
  const { L, lv } = tw();
  const outcomes = L.outcomes as Record<string, Outcome>;
  const asOf = L.days.at(-1)?.asOf ?? '';
  const key = asOf.slice(0, 7);
  const closed = lv.lifecycles.filter((x) => x.owner === 'engine' && x.state === 'closed' && typeof x.r === 'number');
  const calCloses: ConsoleClose[] = closed
    .filter((x) => x.exitDay && !SHADOW_ENGINES.has(x.engine))
    .map((x) => ({ sym: x.sym, engineName: engineName(x.engine), r: x.r!, exitDay: x.exitDay! }));
  const month = pnlCalendar(calCloses, { first: L.days[0]?.asOf, last: asOf }).find((m) => m.key === `${key}-01`);

  const rows = closed
    .filter((x) => x.exitDay?.startsWith(key) && !SHADOW_ENGINES.has(x.engine))
    .map((x) => {
      const o = outcomes[x.pickId] ?? ({} as Outcome);
      return {
        sym: x.sym, engine: x.engine, engineName: engineName(x.engine), r: x.r!, exitDay: x.exitDay!,
        reason: o.reason ?? null, t1: o.t1Hit === true,
        entryDay: o.entryDay ?? null,
      };
    })
    .sort((a, b) => a.exitDay.localeCompare(b.exitDay) || a.sym.localeCompare(b.sym));

  const byEngineMap = new Map<string, MonthEngineLine>();
  for (const row of rows) {
    const line = byEngineMap.get(row.engine) ?? { engine: row.engine, name: row.engineName, closes: 0, netR: 0 };
    line.closes++; line.netR = r2(line.netR + row.r); byEngineMap.set(row.engine, line);
  }
  const extremes = closeExtremes(rows);
  const withReason = (c: ConsoleClose | null) => (c ? { ...c, reason: rows.find((x) => x.sym === c.sym && x.exitDay === c.exitDay)?.reason ?? null } : null);
  /* A stop-out is a close whose filed reason is the stop itself — evaluation.ts's own test. */
  const isStopOut = (reason?: string | null) => !!reason && /^Stop( \(|$)/.test(reason);
  return {
    key, label: month?.label ?? key, asOf,
    closes: month?.closes ?? 0,
    netR: month?.totalR ?? 0,
    byEngine: [...byEngineMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
    best: withReason(extremes?.best ?? null),
    worst: withReason(extremes?.worst ?? null),
    stopOuts: rows.filter((x) => isStopOut(x.reason)).map(({ sym, engine, exitDay, r }) => ({ sym, engine, exitDay, r })),
    targetFirst: rows.filter((x) => x.t1).length,
    /* The Record table's own re-entry test: an earlier close of the same name, out before this entry. */
    reentries: rows
      .filter((x) => x.entryDay && closed.some((prior) => prior.sym === x.sym && prior.exitDay && prior.exitDay < x.entryDay!))
      .map(({ sym, engine, exitDay, r }) => ({ sym, engine, exitDay, r })),
    rows: rows.map(({ sym, engineName, r, exitDay, reason, t1 }) => ({ sym, engineName, r, exitDay, reason, t1 })),
  };
}

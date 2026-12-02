import type { Ledger, Outcome } from './ledger.ts';
import type { LedgerView } from './ledgerview.ts';
import { SIGNAL_ENGINES } from './quant.ts';

type GateFeed = { gate?: { date?: unknown; on?: unknown }; gate_history?: { d?: unknown; on?: unknown }[] };
/** An exact-date reading from the public swing archive, not an assertion that the gate drove the paper selection. */
export function gateForDate(feed: GateFeed | null | undefined, asOf: string): boolean | undefined {
  const history = Array.isArray(feed?.gate_history) ? feed.gate_history : [];
  const values = history.filter((row) => row?.d === asOf && typeof row.on === 'boolean').map((row) => row.on as boolean);
  if (feed?.gate?.date === asOf && typeof feed.gate.on === 'boolean') values.push(feed.gate.on);
  return values.length && values.every((v) => v === values[0]) ? values[0] : undefined;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const round = (v: number) => Math.round(v * 100) / 100;
const sum = (values: readonly number[]) => values.reduce((a, v) => a + v, 0);
const coverage = (values: (number | null | undefined)[]) => {
  const nums = values.filter(finite);
  return { value: nums.length ? round(sum(nums)) : null, n: nums.length, total: values.length };
};
/** Read optional explicit measurements without changing the ledger schema or writing/reconstructing historical entries. */
type ReportOutcome = Outcome & { rGross?: number | null; rOpenUnrealised?: number | null };
type BookView = Pick<LedgerView, 'lifecycles' | 'validation'>;

export function engineScorecards(ledger: Pick<Ledger, 'outcomes' | 'voided'>, view: BookView) {
  const engines = SIGNAL_ENGINES.map(({ id, name }) => ({ id, name }));
  const engineIds = new Set<string>(engines.map(({ id }) => id));
  const positions = view.lifecycles.filter((row) => row.owner === 'engine' && engineIds.has(row.engine)
    && !ledger.voided?.[row.pickId] && (row.state === 'open' || row.state === 'closed'));
  const outcomes: Record<string, ReportOutcome> = ledger.outcomes;
  return [{ id: 'ALL', name: 'Whole paper book' }, ...engines].map(({ id, name }) => {
    const rows = id === 'ALL' ? positions : positions.filter((row) => row.engine === id);
    const closed = rows.filter((row) => row.state === 'closed');
    const open = rows.filter((row) => row.state === 'open');
    const net = coverage(closed.map(({ r }) => r)); // Same cost basis as the Record's other net figures.
    const gross = coverage(closed.map(({ pickId }) => outcomes[pickId]?.rGross));
    const markDays: string[] = [];
    const unrealised = coverage(open.map(({ pickId }) => {
      const o = outcomes[pickId];
      if (o?.status !== 'open' || !o.markDay || !/^\d{4}-\d{2}-\d{2}$/.test(o.markDay)) return null;
      // Legacy net R includes booked partial exits. Only use it if no partial exit is on record.
      const value = o.rOpenUnrealised ?? (o.t1Hit || o.t1Day || o.t1Px || o.t2Hit || o.t2Day || o.t2Px ? null : o.r);
      if (finite(value)) markDays.push(o.markDay);
      return value;
    }));
    markDays.sort();
    const comparable = closed.filter(({ basis, rules }) => basis === 'as-filed' && rules === view.validation.rules)
      .map(({ r }) => r).filter(finite);
    const wins = comparable.filter((r) => r > 0);
    const losses = comparable.filter((r) => r < 0);
    return {
      id, name, open: open.length, closed: closed.length, symbols: new Set(rows.map(({ sym }) => sym)).size,
      gross, net, unrealised: { ...unrealised, first: markDays[0] ?? null, last: markDays.at(-1) ?? null },
      qualifying: comparable.length, needed: view.validation.needed,
      winRate: comparable.length >= view.validation.needed ? round(wins.length * 100 / comparable.length) : null,
      profitFactor: comparable.length >= view.validation.needed && losses.length ? round(sum(wins) / -sum(losses)) : null,
      noLosses: comparable.length >= view.validation.needed && wins.length > 0 && !losses.length,
    };
  });
}

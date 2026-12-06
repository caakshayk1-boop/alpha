/**
 * Scenario B for the Freedom Planner prototype: a second set of the visitor's own numbers,
 * held beside the plan (Scenario A) so an interview can test kinder and harsher assumptions
 * live, with the facilitator watching the same sums answer both. Every figure here is
 * freedom.ts's own — each side is freedomPlan on its inputs with no levers pulled, and the
 * corpus at the shared horizon is freedom.ts's futureValue — so the comparison can never
 * drift from the plan it stands beside. Pure: no DOM, no store, no network. The two storage
 * helpers only shape the JSON string the page keeps under the prototype's one key; they
 * never touch a store themselves.
 */
import { freedomPlan, futureValue, monthlyRate, realAnnualRate, type FreedomInputs, type FreedomPlan } from './freedom.ts';

export interface ScenarioComparison {
  /** Scenario A: freedomPlan on A's inputs, no levers — the plan above, unchanged. */
  a: FreedomPlan;
  /** Scenario B: freedomPlan on B's inputs, no levers. */
  b: FreedomPlan;
  /** The month both piles are read at: the later of the two freedom months when both plans
   *  arrive, otherwise the plan page's own 600-month cap for a plan that never arrives. */
  horizonMonths: number;
  /** A's pile at the horizon, from futureValue on A's own figures. */
  aCorpus: number;
  /** B's pile at the horizon, from futureValue on B's own figures. */
  bCorpus: number;
  /** bCorpus − aCorpus: positive when B's pile stands higher at the horizon. */
  corpusDiff: number;
  /** B's monthly saving − A's: positive when B puts more away each month. */
  monthlyDiff: number;
  /** B's freedom month − A's; null when either plan never arrives. */
  monthsDiff: number | null;
}

const NO_LEVERS = { saveMore: 0, earnMore: 0, spendLess: 0 };
const UNREACHED_HORIZON = 600; // the plan page's own cap for a walk with no freedom month

export function compareScenarios(a: FreedomInputs, b: FreedomInputs, from: Date = new Date()): ScenarioComparison {
  const pa = freedomPlan(a, NO_LEVERS, from);
  const pb = freedomPlan(b, NO_LEVERS, from);
  const horizonMonths = pa.months != null && pb.months != null ? Math.max(pa.months, pb.months) : UNREACHED_HORIZON;
  const corpusAt = (inputs: FreedomInputs, plan: FreedomPlan): number =>
    futureValue(inputs.current, plan.monthlySaving, monthlyRate(realAnnualRate(inputs.returnPct, inputs.inflationPct)), horizonMonths);
  const aCorpus = corpusAt(a, pa);
  const bCorpus = corpusAt(b, pb);
  return {
    a: pa,
    b: pb,
    horizonMonths,
    aCorpus,
    bCorpus,
    corpusDiff: bCorpus - aCorpus,
    monthlyDiff: pb.monthlySaving - pa.monthlySaving,
    monthsDiff: pa.months == null || pb.months == null ? null : pb.months - pa.months,
  };
}

/* The stored shape. The prototype keeps ONE key (rulebook-prototype/1), whose object already
   carries the end screen's tally. Scenario B is one optional field on that same object —
   absent until the visitor makes a B, so an object saved before B existed loads exactly as
   it always did, and every other field (the tally's counts and mine) is carried through
   untouched by both helpers. */

const FIELDS = ['income', 'spend', 'current', 'returnPct', 'inflationPct', 'multiple'] as const;

/** A stored scenarioB worth using, or null: every field a finite number, none below zero,
 *  and a multiple above zero (freedom.ts reads a zero multiple as 25, which would silently
 *  change the visitor's B — a half-shaped B is no B). */
function asInputs(v: unknown): FreedomInputs | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const out = {} as Record<(typeof FIELDS)[number], number>;
  for (const f of FIELDS) {
    const n = o[f];
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null;
    out[f] = n;
  }
  if (!(out.multiple > 0)) return null;
  return out;
}

/** The Scenario B kept in a stored object, or null when there is none to keep: no stored
 *  object, an object saved before B existed, a corrupt string and a half-shaped B all answer
 *  null, which the page reads as "B has not been made yet" — the behaviour every stored
 *  object had before this field existed. */
export function readScenarioB(raw: string | null): FreedomInputs | null {
  if (!raw) return null;
  try {
    const o: unknown = JSON.parse(raw);
    if (!o || typeof o !== 'object') return null;
    return asInputs((o as Record<string, unknown>).scenarioB);
  } catch { return null; }
}

/** The stored object with Scenario B set — or, with null, removed — and every other field
 *  carried through untouched. An unreadable existing value starts again from an empty
 *  object, the same answer the tally itself gives a corrupt store. */
export function withScenarioB(raw: string | null, b: FreedomInputs | null): string {
  let o: Record<string, unknown> = {};
  if (raw) {
    try {
      const p: unknown = JSON.parse(raw);
      if (p && typeof p === 'object' && !Array.isArray(p)) o = p as Record<string, unknown>;
    } catch { /* start again from an empty object */ }
  }
  if (b === null) delete o.scenarioB;
  else o.scenarioB = { income: b.income, spend: b.spend, current: b.current, returnPct: b.returnPct, inflationPct: b.inflationPct, multiple: b.multiple };
  return JSON.stringify(o);
}

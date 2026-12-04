/* The evaluation figures behind Method's prose, generated from the same filed ledger the Record reads — never
   hand-written, so the handbook cannot drift from the record again. Two universes are kept apart and named:
   the book (positions the rules actually took, from the ledger view's lifecycles) and every recorded
   observation (each filed pick's outcome, taken or not). A stop-out is a closed outcome whose filed reason
   is the stop itself ("Stop", "Stop (gapped through)"); a break-even stop after the first target is a
   different exit and is not counted. Pure: the page passes the ledger pieces in. */
export interface EvalPick { id: string; sym: string; engine: string }
export interface EvalOutcome { status: string; r?: number | null; reason?: string }
export interface EvalLifecycle { pickId: string; sym: string; engine: string; owner: string; state: string; r: number | null }
export interface EngineEval { engine: string; observedCloses: number; observedWins: number; observedNetR: number; bookCloses: number; bookNetR: number }
export interface EvaluationSummary {
  through: string | null;
  engines: EngineEval[];
  stopOutsObserved: { sym: string; times: number }[];
  stopOutsBook: { sym: string; times: number }[];
}

const isStopOut = (reason?: string) => !!reason && /^Stop( \(|$)/.test(reason);
const round2 = (v: number) => Math.round(v * 100) / 100;
const byTimes = (a: { sym: string; times: number }, b: { sym: string; times: number }) => b.times - a.times || a.sym.localeCompare(b.sym);

export function evaluationSummary(args: {
  days: readonly { asOf: string }[];
  picks: readonly EvalPick[];
  outcomes: Record<string, EvalOutcome>;
  lifecycles: readonly EvalLifecycle[];
  engines: readonly string[];
}): EvaluationSummary {
  const { days, picks, outcomes, lifecycles, engines } = args;
  const observed = new Map<string, { closes: number; wins: number; netR: number }>();
  const stopObs = new Map<string, number>();
  for (const p of picks) {
    const o = outcomes[p.id];
    if (!o || o.status !== 'closed' || typeof o.r !== 'number' || !Number.isFinite(o.r)) continue;
    const e = observed.get(p.engine) ?? { closes: 0, wins: 0, netR: 0 };
    e.closes++; if (o.r > 0) e.wins++; e.netR += o.r;
    observed.set(p.engine, e);
    if (isStopOut(o.reason)) stopObs.set(p.sym, (stopObs.get(p.sym) ?? 0) + 1);
  }
  const book = new Map<string, { closes: number; netR: number }>();
  const stopBook = new Map<string, number>();
  for (const x of lifecycles) {
    if (x.owner !== 'engine' || x.state !== 'closed') continue;
    const e = book.get(x.engine) ?? { closes: 0, netR: 0 };
    e.closes++; if (typeof x.r === 'number' && Number.isFinite(x.r)) e.netR += x.r;
    book.set(x.engine, e);
    if (isStopOut(outcomes[x.pickId]?.reason)) stopBook.set(x.sym, (stopBook.get(x.sym) ?? 0) + 1);
  }
  return {
    through: days.at(-1)?.asOf ?? null,
    engines: engines.map((engine) => ({
      engine,
      observedCloses: observed.get(engine)?.closes ?? 0,
      observedWins: observed.get(engine)?.wins ?? 0,
      observedNetR: round2(observed.get(engine)?.netR ?? 0),
      bookCloses: book.get(engine)?.closes ?? 0,
      bookNetR: round2(book.get(engine)?.netR ?? 0),
    })),
    stopOutsObserved: [...stopObs.entries()].map(([sym, times]) => ({ sym, times })).sort(byTimes),
    stopOutsBook: [...stopBook.entries()].map(([sym, times]) => ({ sym, times })).sort(byTimes),
  };
}

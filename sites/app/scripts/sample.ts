/* A SAMPLE ledger for screenshots only, built with the app's own schema functions so it is exactly what the app would save.
   Every screenshot that uses it is labelled "sample" in its file name. Symbols are placeholders, not ideas. */
import { emptyLedger, rulebookFrom, lockDecision, addOutcome, type Draft } from '../src/lib/ledger/schema.ts';

const ck = { ruleFired: true, withinLimits: true, reasonWritten: true, exitLevelSet: true };
const take = (symbol: string, level: number, reason: string): Draft => ({ symbol, source: 'own', action: 'paper-take', reason, level, riskPct: 1, checklist: ck });
const sit = (symbol: string, reason: string): Draft => ({ symbol, source: 'board', action: 'sit-out', reason, level: null, riskPct: 0, checklist: { ...ck, ruleFired: false, withinLimits: false, exitLevelSet: false } });

export async function sampleLedger(): Promise<string> {
  const days = ['2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];
  const at = (d: string, h: number) => `${d}T0${h}:30:00.000Z`;
  let L = emptyLedger(at(days[0], 2));
  L = { ...L, rulebook: rulebookFrom({ maxOpen: 3, riskPct: 1, checkIn: 'both' }, at(days[0], 2)) };
  const plan: [Draft, boolean | null][] = [
    [take('SAMPLE-A', 101.5, 'Rule 1 applies: the close held above my written level for three sessions.'), true],
    [sit('SAMPLE-B', 'Already near my open limit and the reason was not clear enough to write down.'), true],
    [take('SAMPLE-C', 248, 'Rule 1 applies. Closing level set below the last swing on paper.'), false],
    [take('SAMPLE-D', 57.2, 'Rule 1 applies; written level is the prior session low.'), true],
    [sit('SAMPLE-E', 'Market gate was off, so I sat this out as my rules ask.'), true],
    [take('SAMPLE-F', 912, 'Rule 1 applies. Level set where the setup would be wrong.'), true],
    [take('SAMPLE-G', 33.4, 'Rule 1 applies; I will close on paper if it settles under the level.'), null],
  ];
  for (let i = 0; i < plan.length; i++) {
    L = await lockDecision(L, plan[i][0], at(days[i], 3));
    const dec = L.decisions.at(-1)!;
    if (plan[i][1] !== null) L = addOutcome(L, { decisionId: dec.id, followed: plan[i][1]!, closed: true, note: plan[i][1] ? 'Followed the rule as written.' : 'Moved my level after locking; did not follow rule 3.' }, at(days[i], 9));
  }
  return JSON.stringify(L);
}

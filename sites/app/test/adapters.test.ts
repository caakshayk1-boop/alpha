/* See and Prove adapters: the system's own figures, shaped for the app. Pure-fixture checks, then the same checks on the real ledgers
   (run with the alias hooks, so the figures are the ones the live sites build from). Written before the adapters (SLICES.md, app slice 2). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshness, marketState, engineCards, boardGroups, type Signals } from '../src/lib/adapters/see.ts';
import { bookCards } from '../src/lib/adapters/books.ts';
import { ADVICE_WORDS, adviceHits } from '../src/lib/copy-guard.ts';
import { appData } from '@twsite/app/data.ts';
import { tripwireGlance } from '@twsite/lib/pnl-glance.ts';
import { rulebookGlance } from '@rbsite/lib/pnl-glance.ts';

const ist = (day: string, hhmm: string) => Date.parse(`${day}T${hhmm}:00+05:30`);

test('freshness reads sessions, not calendar days', () => {
  assert.equal(freshness('2026-12-11', ist('2026-12-13', '10:00')).state, 'fresh');      // Sunday after Friday's close
  assert.equal(freshness('2026-12-11', ist('2026-12-14', '12:00')).state, 'fresh');      // Monday before its close
  const eve = freshness('2026-12-11', ist('2026-12-14', '20:00'));
  assert.equal(eve.state, 'pending'); assert.equal(eve.behind, 1);                          // Monday evening, tonight's run not in yet
  const next = freshness('2026-12-11', ist('2026-12-15', '09:00'));
  assert.equal(next.state, 'stale'); assert.equal(next.behind, 1);                          // the next morning it is stale
  assert.equal(freshness(null, ist('2026-12-14', '12:00')).state, 'missing');
  assert.match(next.label, /1 session behind/);
});

const sig: Signals = {
  data_through: '2026-12-11', generated: '2026-12-12T08:31:46Z', alertable: false, alert_why: 'Alerts off: needs more evidence.',
  gate: { date: '2026-12-11', on: true, passed: 3, checks: [{ rule: 'A', ok: true, value: '1' }, { rule: 'B', ok: true, value: '2' }, { rule: 'C', ok: true, value: '3' }] },
  gate_history: Array.from({ length: 40 }, (_, i) => ({ d: `2026-10-${String((i % 28) + 1).padStart(2, '0')}`, on: i % 3 !== 0 })),
};

test('market state says what the gate sees, with its own date', () => {
  const m = marketState(sig, ist('2026-12-13', '10:00'));
  assert.equal(m.asOf, '2026-12-11'); assert.equal(m.on, true);
  assert.equal(m.line, 'Market gate on: 3 of 3 checks pass');
  assert.equal(m.history.length, 20);
  assert.equal(m.alerts.on, false); assert.match(m.alerts.why, /Alerts off/);
  assert.equal(marketState(null, ist('2026-12-13', '10:00')).state, 'missing');
});

const tw = {
  asOf: '2026-12-11', nextDay: '2026-12-14', gate: null,
  book: { totalR: 4, closes: 31, closedN: 31, decided: 40, open: 9, awaiting: 0, deployedInr: 1, winRate: 60, expectancy: 0.2, needed: 30 },
  engines: [
    { id: 'MOM', name: 'Momentum', line: 'l', horizon: 20, queued: 3, n: 20, totalR: 9.5, winRate: 85, avgR: 0.4 },
    { id: 'ST', name: 'Short-Term', line: 'l', horizon: 10, queued: 0, n: 31, totalR: -1.2, winRate: 48.39, avgR: -0.04 },
  ],
  queue: [{ id: 'taken', title: 'Taken tonight', items: [{ sym: 'A', engine: 'MOM', detail: 'd' }] }, { id: 'skipped', title: 'Passed over, with reasons', items: [] }],
  open: [], closed: [], curve: [],
} as never;

test('engine win rates are withheld below the closes the rules need', () => {
  const [mom, st] = engineCards(tw);
  assert.equal(mom.win, null); assert.match(mom.winNote, /20 of 30 closes/);
  assert.equal(st.win, '48.4%');
  assert.equal(mom.result, '+9.50R'); assert.equal(st.result, '−1.20R');
});

test('the board keeps empty groups visible as empty, and says paper', () => {
  const g = boardGroups(tw);
  assert.equal(g[0].title, 'Taken tonight on paper');
  assert.equal(g[1].count, 0); assert.match(g[1].empty, /nothing/i);
});

test('the copy guard catches advice words and lets process words through', () => {
  assert.deepEqual(adviceHits('Buy now, a sure-shot tip'), ['buy', 'sure-shot', 'tip']);
  assert.deepEqual(adviceHits('Paper decision locked; the stop level is a level, not a forecast.'), []);
  assert.ok(ADVICE_WORDS.length >= 8);
});

// ---- the real ledgers --------------------------------------------------------------------------------------------
test('real data: the two paper books stay separate, each with its own date and unit', () => {
  const cards = bookCards(tripwireGlance(), rulebookGlance());
  assert.equal(cards.length, 2);
  const [t, r] = cards;
  assert.equal(t.id, 'tripwire'); assert.equal(r.id, 'rulebook');
  assert.match(t.unit, /R/); assert.match(r.unit, /paper account/);
  for (const c of cards) { assert.ok(c.asOf, `${c.id} has no as-of date`); assert.match(c.headline, /^[+−]?₹/); assert.ok(c.scope.length > 40); }
  assert.equal(JSON.stringify(cards).includes('combined'), false);
});

test('real data: the app shows the live sites\' own figures', () => {
  const tg = tripwireGlance(), rg = rulebookGlance();
  const [t, r] = bookCards(tg, rg);
  assert.equal(t.raw, tg.total); assert.equal(r.raw, rg.total);
  const a = appData();
  assert.equal(engineCards(a).reduce((n, e) => n + e.closes, 0), a.engines.reduce((n, e) => n + e.n, 0));
});

test('real data: nothing the app shows from the system uses advice words', () => {
  const a = appData();
  const text = JSON.stringify([engineCards(a), boardGroups(a), bookCards(tripwireGlance(), rulebookGlance())]);
  assert.deepEqual(adviceHits(text), []);
});

test('cost wording about a side of a paper fill is not advice, the bare word still is', () => {
  assert.deepEqual(adviceHits('after buy charges; future sell charges are not in it; after buy and sell charges'), []);
  assert.deepEqual(adviceHits('sell before the charges'), ['sell']);
});

test('real data: each book has a short figure in its own unit for the synopsis', () => {
  const tg = tripwireGlance(), rg = rulebookGlance();
  const [t, r] = bookCards(tg, rg);
  assert.match(t.short, /^[+−]?\d+\.\d{2}R$/);
  assert.match(r.short, /^[+−]?\d+\.\d{2}%$/);
  assert.equal(Number(r.short.replace('−', '-').replace('%', '')), Number(rg.share!.toFixed(2)));
});

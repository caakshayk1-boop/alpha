import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vitals, movers, sectorWall, sectorChip, editionCompleteness, funnelStages } from '../src/lib/desk.ts';
import type { Screen, ScreenRow } from '@askakshay/data';

const row = (sym: string, extra: Partial<ScreenRow> & Record<string, unknown> = {}): ScreenRow => ({ sym, name: sym, sector: 'Tech', comp: 50, ...extra }) as ScreenRow;
const screen = (rows: ScreenRow[]): Screen => ({ built_on: '2026-12-03', breadth: { as_of: '2026-12-03', above200: 50.4, counted: rows.length }, rows });

test('vitals counts rows, held and the median; breadth comes from the published block', () => {
  const v = vitals(screen([row('A', { comp: 40 }), row('B', { comp: 60 }), row('C', { comp: null, vet: { s: 'held' } })]));
  assert.equal(v.screened, 3); assert.equal(v.scored, 2); assert.equal(v.median, 50); assert.equal(v.held, 1);
  assert.equal(v.above200, 50.4); assert.equal(v.asOf, '2026-12-03');
});

test('the chip rule is the stated one: Strong at 50, Mixed from 45, Weak below', () => {
  assert.equal(sectorChip(50), 'Strong'); assert.equal(sectorChip(49.9), 'Mixed');
  assert.equal(sectorChip(45), 'Mixed'); assert.equal(sectorChip(44.9), 'Weak');
});

test('the wall drops a sector with no published score and counts its companies as unscored', () => {
  const w = sectorWall(screen([row('A', { comp: 55 }), row('B', { sector: 'Mystery', comp: null })]));
  assert.equal(w.cards.length, 1); assert.equal(w.cards[0].name, 'Tech'); assert.equal(w.unscoredCompanies, 1);
});

test('completeness counts only companies with all four confidences published at 100%', () => {
  const full = { q_conf: 1, g_conf: 1, v_conf: 1, tech_conf: 1 };
  const c = editionCompleteness(screen([row('A', full), row('B', { ...full, g_conf: 0.5 }), row('C', {})]));
  assert.equal(c.full, 1); assert.equal(c.total, 3); assert.equal(c.pct, 33.3);
});

test('movers rank the published score change and say how many companies carry one', () => {
  const m = movers(screen([row('UP', { delta: { comp: 3 } }), row('DOWN', { delta: { comp: -2 } }), row('FLAT', {})]));
  assert.deepEqual(m.gainers.map((x) => x.sym), ['UP']); assert.deepEqual(m.fallers.map((x) => x.sym), ['DOWN']);
  assert.equal(m.changedCount, 2); assert.equal(m.starUp, null);
});

test('the wall reconciles to the vitals: unscored is screened − scored, off-wall is counted apart (A1–A3)', () => {
  const w = sectorWall(screen([
    row('A', { comp: 55 }), row('B', { comp: null }),
    row('C', { sector: 'Mystery', comp: null, vet: { s: 'held' } }), row('D', { sector: 'Mystery', comp: null }),
  ]));
  assert.equal(w.cards.length, 1);
  assert.equal(w.unscoredCompanies, 3); /* B sits inside a scored sector and still counts */
  assert.deepEqual(w.offWall, { n: 2, held: 1 });
  assert.equal(w.cardCompanies + w.offWall.n, 4);
  assert.equal(w.cardHeld + w.offWall.held, 1);
});

test('the funnel narrows cumulatively: every stage is a subset of the one above (Alpha fix 3)', () => {
  const f = funnelStages(screen([
    row('A', { comp: 55, last_date: '2026-12-03' }),                                  /* priced, scored, clear */
    row('B', { comp: 40, last_date: '2026-12-03', vet: { s: 'held' } }),              /* priced, scored, held */
    row('C', { comp: null, last_date: '2026-12-03' }),                                /* priced, unscored */
    row('D', { comp: 70, last_date: '2026-12-02' }),                                  /* scored but priced at the previous close */
    row('E', { comp: 60, last_date: null }),                                          /* no price date */
  ]));
  assert.deepEqual(f.stages.map((x) => x.n), [5, 3, 2, 1]);
  for (let i = 1; i < f.stages.length; i++) assert.ok(f.stages[i].n <= f.stages[i - 1].n, 'stages never widen');
});

test('the funnel reads the tracked universe from the screen header, and tolerates its absence', () => {
  const withHead = funnelStages({ ...screen([row('A', {})]), universe: 'NSE test universe', universe_size: 1000 } as Screen);
  assert.equal(withHead.tracked, 1000); assert.equal(withHead.universe, 'NSE test universe');
  const bare = funnelStages(screen([row('A', {})]));
  assert.equal(bare.tracked, null); assert.equal(bare.universe, null);
});

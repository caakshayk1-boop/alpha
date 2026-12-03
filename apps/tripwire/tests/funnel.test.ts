import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCtx, runEngine, type Q, type Run } from '../src/quant.ts';
import { runSignalEngines } from '../src/signalengine.ts';
import { emptyLedger, record, type Ledger } from '../src/ledger.ts';

/* The per-symbol funnel record: names that passed a rule's tests but were not picked, and names the wide-stop rule set
   aside. The identities that must hold on every run: the wide-stop names are exactly the counted wide stops, the
   not-picked names plus the picks are exactly the passed names (signal engines), and no picked name is ever named. */

const day = '2026-11-03';
const row = (extra: Partial<Q> = {}): Q => ({ sym: 'X', name: 'Example', sector: 'Technology', tier: 'large', liquid: true, turnover_cr: 50, price: 100, sma20: 99, sma50: 90, sma200: 80, atr_pct: 2, rsi: 55, rs3m: 5, r1d: 1, r1w: 4, r1y: 40, r1m: 5, from_high: -3, r6m: 20, sd1y: 20, piotroski: 8, roce_med: 25, de: .3, mf: { rank: 5, of: 100 }, last_date: day, ...extra });
const base = (o: Partial<Q>): Q => ({ sym: 'X', name: 'X', sector: 'Technology', tier: 'large', liquid: true, price: 100, turnover_cr: 50, atr_pct: 2, sma200: 80, rs3m: 5, r1y: 40, r1m: 5, from_high: -3, r6m: 20, sd1y: 20, piotroski: 8, roce_med: 25, de: 0.3, risk_lvl: 'LOW', mf: { rank: 5, of: 100 }, ...o });
const universe = (): Q[] => Array.from({ length: 40 }, (_, i) => base({ sym: 'S' + i, name: 'S' + i, sector: 'Sec' + (i % 8), r1y: 10 + i * 3, r1m: 2, from_high: -30 + i, r6m: i - 5, sd1y: 50 - i, piotroski: 4 + (i % 6), roce_med: 8 + i, mf: { rank: i + 1, of: 40 } }));

test('quant runner: wide-stop names are exactly the counted wide stops, and no pick is named', () => {
  const rows = universe().map((r) => ({ ...r, atr_pct: 9 }));
  const run = runEngine('MOM', rows, buildCtx(rows), day);
  const wide = (run.funnelNames ?? []).filter((f) => f.kind === 'wide-stop');
  assert.equal(run.picks.length, 0);
  assert.ok(run.funnel.skippedWideStop > 0);
  assert.equal(wide.length, run.funnel.skippedWideStop);
  assert.ok(wide.every((f) => /stop would sit/i.test(f.detail)));
});

test('quant runner: sector-cap names are named with their sector, picks never appear', () => {
  const rows = universe().map((r) => ({ ...r, sector: 'Same' }));
  const run = runEngine('MOM', rows, buildCtx(rows), day);
  const picked = new Set(run.picks.map((p) => p.sym));
  assert.ok((run.funnelNames ?? []).length > 0);
  assert.ok((run.funnelNames ?? []).every((f) => !picked.has(f.sym)));
  assert.ok((run.funnelNames ?? []).some((f) => f.kind === 'not-picked' && /Same/.test(f.detail)));
});

test('signal runner: not-picked names plus picks equal the passed count; wide names equal the wide count', () => {
  const rows = Array.from({ length: 12 }, (_, i) => row({ sym: 'S' + i, name: 'S' + i, sector: 'Sec' + (i % 3), r1y: 30 + i * 4, roce_med: 20 + i, mf: { rank: i + 1, of: 12 } }));
  const { runs } = runSignalEngines(rows, day, day);
  for (const run of runs) {
    const names = run.funnelNames ?? [];
    const wide = names.filter((f) => f.kind === 'wide-stop').length;
    const notPicked = names.filter((f) => f.kind === 'not-picked').length;
    assert.equal(wide, run.funnel.skippedWideStop, `${run.id} wide-stop identity`);
    assert.equal(notPicked + run.funnel.picked, run.funnel.passed, `${run.id} passed identity`);
    const picked = new Set(run.picks.map((p) => p.sym));
    assert.ok(names.every((f) => !picked.has(f.sym)), `${run.id} never names a pick`);
    assert.ok(names.every((f) => f.detail.length > 0), `${run.id} every name carries its reason`);
  }
});

test('signal runner: a held name is named as passed-not-picked, with the held reason', () => {
  const rows = [row({ sym: 'HELD' }), row({ sym: 'FREE', name: 'Free' })];
  const first = runSignalEngines(rows, day, day);
  const held = new Set(first.picks.map((p) => p.sym));
  assert.ok(held.size > 0);
  const again = runSignalEngines(rows, day, day, undefined, held);
  const named = (again.runs.flatMap((r) => r.funnelNames ?? []));
  assert.ok(named.some((f) => held.has(f.sym) && /already open or awaiting/i.test(f.detail)));
});

test('record(): the funnel is written on the new night only, and a run without names writes none', () => {
  const funnelRun: Run = { id: 'MOM', picks: [], funnel: { universe: 10, eligible: 8, passed: 3, skippedWideStop: 1, picked: 0 }, funnelNames: [{ sym: 'WIDE', name: 'Wide Co', kind: 'wide-stop', detail: 'The stop would sit 20.0% below the close.' }, { sym: 'LEFT', name: 'Left Co', kind: 'not-picked', detail: 'Book full.' }] };
  const plainRun: Run = { id: 'QLT', picks: [], funnel: { universe: 10, eligible: 8, passed: 2, skippedWideStop: 0, picked: 0 } };
  const l0: Ledger = emptyLedger('2026-11-02T00:00:00.000Z');
  const one = record(l0, [plainRun], '2026-11-02', '2026-11-02T00:00:00.000Z');
  assert.equal(one.skipped, null);
  assert.ok(!('funnel' in one.ledger.days[0]), 'a night written by a runner without names keeps counts only');
  const two = record(one.ledger, [funnelRun, plainRun], '2026-11-03', '2026-11-03T00:00:00.000Z');
  assert.equal(two.skipped, null);
  assert.deepEqual(two.ledger.days[1].funnel, { MOM: funnelRun.funnelNames });
  assert.ok(!('funnel' in two.ledger.days[0]), 'the earlier night is not backfilled');
});

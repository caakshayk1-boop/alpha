import assert from 'node:assert/strict';
import test from 'node:test';
import { DESK_KEY } from '../src/lib/desk-restore.ts';
import { checkRules, deskScore, paperSize, paperView, rehearse, toBars, updateDesk } from '../src/lib/desk-work.ts';

const memory = (raw: string | null = null) => { const m = new Map<string, string>(raw === null ? [] : [[DESK_KEY, raw]]); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
const DAY = 86400, T0 = 1790000000;
const flat = (n: number, px = 100) => ({ t: Array.from({ length: n }, (_, i) => T0 + i * DAY), o: Array(n).fill(px), h: Array(n).fill(px * 1.01), l: Array(n).fill(px * 0.99), c: Array(n).fill(px) });

test('a watch rule trips on the second close, because the first is kept', () => {
  const rule = { id: 'w', sym: 'TCS', kind: 'price-above' as const, level: 100, created: '2026-12-01' };
  const a = checkRules([rule], [{ sym: 'TCS', price: 98, last_date: '2026-12-02' }]);
  assert.equal(a.changed, true); assert.equal(a.rules[0].day, '2026-12-02'); assert.equal(a.rules[0].tripped, undefined);
  const b = checkRules(a.rules, [{ sym: 'TCS', price: 103, last_date: '2026-12-03' }]);
  assert.equal(b.rules[0].tripped, '2026-12-03');
  assert.equal(checkRules(b.rules, [{ sym: 'TCS', price: 103, last_date: '2026-12-03' }]).changed, false);
});
test('one part changes; the rest of the save, known or not, is kept', () => {
  const s = memory(JSON.stringify({ v: 1, follows: ['TCS'], entries: [], plans: [], extra: { keep: 1 } }));
  const r = updateDesk(s, 'watchRules', (x) => ({ ...x, follows: [], watchRules: [{ id: 'a', sym: 'TCS', kind: 'rsi-above', level: 70, created: '2026-12-01' }] }));
  assert.equal(r.ok, true);
  const saved = JSON.parse(s.getItem(DESK_KEY)!);
  assert.deepEqual(saved.follows, ['TCS']); assert.deepEqual(saved.extra, { keep: 1 }); assert.equal(saved.watchRules.length, 1);
});
test('a damaged save, a bad change, a race and a failed write are refused', () => {
  const bad = memory('{nope'); assert.equal(updateDesk(bad, 'paper', (s) => s).ok, false); assert.equal(bad.getItem(DESK_KEY), '{nope');
  const s = memory(); assert.equal(updateDesk(s, 'watchRules', (x) => ({ ...x, watchRules: [{ id: 'a' } as any] })).ok, false); assert.equal(s.getItem(DESK_KEY), null);
  let n = 0; assert.equal(updateDesk({ getItem: () => (++n === 1 ? null : '{}'), setItem() {} }, 'paper', (x) => x).ok, false);
  assert.equal(updateDesk({ getItem: () => null, setItem() { throw Error('quota'); } }, 'paper', (x) => x).ok, false);
});
test('size never risks more than asked, nor costs more than is there', () => {
  assert.equal(paperSize(100, 95, 1000), 200); assert.equal(paperSize(100, 95, 1000, 5000), 50);
  assert.equal(paperSize(100, 100, 1000), 0); assert.equal(paperSize(100, 95, NaN), 0);
});
test('a paper trade waits for the next open, then follows its stop', () => {
  const p = { id: 'x', sym: 'A', engine: 'yours', asOf: '2026-12-01', ref: 100, stop: 95, horizon: 20, qty: 10, takenAt: T0 + 4 * DAY };
  assert.equal(paperView(p, flat(5)).status, 'pending');
  assert.equal(paperView(p, flat(8)).status, 'open');
  const x = flat(8); x.l[6] = 90; assert.equal(paperView(p, x).reason, 'Stop');
  assert.match(paperView({ ...p, lastView: paperView(p, flat(8)) }, null).dataNote!, /last state seen/);
  assert.equal(paperView(p, null).status, 'waiting');
  assert.match(paperView({ ...p, takenAt: T0 - DAY * 200 }, flat(8)).dataNote!, /starts after this trade/);
  const closed = paperView(p, x); assert.deepEqual(paperView({ ...p, lastView: closed }, flat(8)), closed);
});
test('the rehearsal only counts finished runs and leaves out a forming bar', () => {
  const r = rehearse(toBars(flat(60)), 5); assert.ok(r.runs.length >= 7); assert.equal(r.stopped, 0); assert.ok(r.median! < 0, 'costs are charged');
  assert.equal(rehearse(toBars(flat(10)), 5).runs.length, 0); assert.equal(rehearse(toBars(flat(60)), 0).median, null);
  const fall = flat(60); fall.l = fall.l.map(() => 80); assert.equal(rehearse(toBars(fall), 5).stopped, r.runs.length);
  assert.equal(toBars({ ...flat(3), c: [1, NaN, 2] } as any).length, 2);
});
test('the score keeps results apart from open trades', () => {
  const v = (status: string, r: number | null) => ({ id: '', status, r, sessions: 0, left: 0, mark: null, markKind: null, pnl: null, pct: null } as any);
  assert.deepEqual(deskScore([v('closed', 1), v('closed', -1.2), v('open', 0.4), v('pending', null), v('skipped', null)]), { open: 1, waiting: 1, done: 2, won: 1, openR: 0.4, doneR: -0.2 });
});

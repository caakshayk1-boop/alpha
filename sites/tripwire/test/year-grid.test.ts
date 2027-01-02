import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yearGrid, levelOf } from '../src/app/year-grid.ts';

const closed = [{ exitDay: '2026-12-01', r: 1.2 }, { exitDay: '2026-12-01', r: -0.4 }, { exitDay: '2026-12-03', r: -2 }, { exitDay: '2026-12-10', r: 3.1 }];
test('sums a day and keeps blank days as no closes, never zero', () => {
  const g = yearGrid(closed, '2026-12-11');
  const all = g.weeks.flatMap((w) => w.days).filter(Boolean);
  assert.equal(all.find((d) => d!.date === '2026-12-01')!.r, 0.8);
  assert.equal(all.find((d) => d!.date === '2026-12-02')!.r, null);
  assert.equal(g.totalR, 1.9); assert.equal(g.closes, 4); assert.equal(g.days, 3);
  assert.equal(g.best!.date, '2026-12-10'); assert.equal(g.worst!.date, '2026-12-03');
});
test('weeks start on Monday, weekdays only, and stop at the latest close', () => {
  const g = yearGrid(closed, '2026-12-11');
  assert.equal(g.weeks[0].start, '2026-11-30');
  assert.ok(g.weeks.every((w) => w.days.length === 5));
  assert.equal(g.weeks.at(-1)!.days.at(-1)!.date, '2026-12-11');
});
test('the window is capped at a year', () => {
  const g = yearGrid([{ exitDay: '2024-01-02', r: 1 }, { exitDay: '2026-12-10', r: 1 }], '2026-12-11');
  assert.ok(g.weeks.length <= 53);
});
test('shade levels carry the sign', () => { assert.equal(levelOf(-2), -3); assert.equal(levelOf(0.3), 1); assert.equal(levelOf(null), null); });
test('an empty record gives an empty grid', () => { assert.equal(yearGrid([], '2026-12-11').weeks.length, 0); });

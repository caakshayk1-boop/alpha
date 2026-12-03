import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engineStatus, type WallLifecycle } from '../src/lib/engine-wall.ts';

const lc = (engine: string, state: string, exitDay: string | null, r: number | null): WallLifecycle => ({ engine, owner: 'engine', state, exitDay, r });
const sessions = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09', '2026-11-10'];

test('an engine holding positions with a non-negative trailing five is Active', () => {
  const s = engineStatus('MOM', [lc('MOM', 'open', null, null), lc('MOM', 'closed', '2026-11-09', 1.2), lc('MOM', 'closed', '2026-11-10', 0.4)], sessions);
  assert.equal(s.state, 'active'); assert.equal(s.open, 1); assert.equal(s.trailingR, 1.6);
});

test('a negative trailing five is In drawdown, even while holding positions', () => {
  const s = engineStatus('QLT', [lc('QLT', 'open', null, null), lc('QLT', 'closed', '2026-11-06', -1), lc('QLT', 'closed', '2026-11-09', -0.5), lc('QLT', 'closed', '2026-11-10', 0.2)], sessions);
  assert.equal(s.state, 'drawdown'); assert.equal(s.trailingR, -1.3);
});

test('a flat engine just off a loss is Cooling down, and cooling beats drawdown', () => {
  const s = engineStatus('ST', [lc('ST', 'closed', '2026-11-04', -2), lc('ST', 'closed', '2026-11-09', -1)], sessions);
  assert.equal(s.state, 'cooling'); assert.equal(s.sessionsSinceClose, 1);
});

test('the cooling window is five sessions: at five it still cools, at six it is drawdown instead', () => {
  const s = engineStatus('ST', [lc('ST', 'closed', '2026-11-02', 2), lc('ST', 'closed', '2026-11-03', -1)], sessions);
  assert.equal(s.sessionsSinceClose, 5);
  assert.equal(s.state, 'cooling');
  const older = engineStatus('ST', [lc('ST', 'closed', '2026-11-02', -1)], sessions);
  assert.equal(older.sessionsSinceClose, 6);
  assert.equal(older.state, 'drawdown');
});

test('an engine with no closes is Active with no trailing figure', () => {
  const s = engineStatus('MOM', [lc('MOM', 'awaiting', null, null)], sessions);
  assert.equal(s.state, 'active'); assert.equal(s.trailingR, null); assert.equal(s.awaiting, 1); assert.equal(s.sessionsSinceClose, null);
});

test('other owners and other engines never leak into a status', () => {
  const rows: WallLifecycle[] = [
    { engine: 'MOM', owner: 'you', state: 'closed', exitDay: '2026-11-10', r: -9 },
    lc('QLT', 'closed', '2026-11-10', -9),
    lc('MOM', 'closed', '2026-11-10', 0.5),
  ];
  const s = engineStatus('MOM', rows, sessions);
  assert.equal(s.state, 'active'); assert.equal(s.trailingR, 0.5);
});

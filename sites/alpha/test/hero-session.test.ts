import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heroSession } from '../src/lib/hero-session.ts';
import type { LiveState } from '../src/islands/live.ts';
const now = Date.parse('2026-12-02T06:10:00Z');
const t = now/1000;
const row = (pct: number | null, time = t) => ({px:pct == null ? 100 : 100+pct,prev:pct == null ? null : 100,t:time,pct});
const data = new Map([['AA',row(2,t-40)], ['BB',row(-3,t-90)], ['CC',row(0,t-30)], ['DD',row(90,t-1860)],
  ['EE',row(90,t+10)], ['FF',row(null)],['GG',row(100)],['HH',row(80,t-24*60*60)]]);
const allowed = new Set(['AA','BB','CC','DD','EE','FF','HH']);
const state: LiveState = { quotes:data, at:t, open:true, fresh:true, phase:'continuous', session:'2026-12-02' };

test('homepage accepts only current, timely measurable symbols in the screened universe', () => {
 const result = heroSession(state, allowed, '2026-12-01', now)!;
 assert.deepEqual([result.measured, result.up, result.down], [3,1,1]);
 assert.equal(result.newest,t-30);
 assert.equal(result.high!.symbol,'AA'); assert.equal(result.low!.symbol,'BB');
});
test('homepage falls back if closed, superseded by a published close, or nothing qualifying remains', () => {
 assert.equal(heroSession({...state,phase:'closed'}, allowed, '2026-12-01', now),null);
 assert.equal(heroSession(state, allowed, '2026-12-02', now),null);
 assert.equal(heroSession(state, allowed, '2026-12-03', now),null);
 assert.equal(heroSession(state, new Set(['HH']), '2026-12-01', now),null);
 assert.equal(heroSession({...state,fresh:false}, allowed, '2026-12-01', now),null);
});
test('closing auction observation is usable but never treated as the close; no opposite mover is invented', () => {
 const result = heroSession({...state,phase:'auction'}, new Set(['AA','CC']), '2026-12-01', now)!;
 assert.equal(result.high!.symbol,'AA');
 assert.equal(result.low,null);
 assert.equal(result.measured,2);
});

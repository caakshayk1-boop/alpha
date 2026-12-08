import test from 'node:test';
import assert from 'node:assert/strict';
import { JOBS, decide, QUIET_MIN, MAX_PER_DAY } from '../scripts/ledger-catchup.mjs';

const job = (w) => JOBS.find((j) => j.workflow === w);
const ist = (s) => Date.parse(s + '+05:30');
const files = (o = {}) => ({
  tripwire: { days: [{ asOf: o.tw ?? '2026-12-07' }] },
  lockedfree: { as_of: o.lf ?? '2026-12-08' },
  editions: (o.ed ?? ['2026-12-04.json', '2026-12-07.json', 'README.md']),
});
const done = (createdAt, event = 'schedule', actor = 'caakshayk1-boop') => ({ status: 'completed', createdAt, event, actor });

test('8 Dec 2026 replay: the LockedFree ledger on 4 Dec, the evening after Monday and Tuesday closed, is dispatched', () => {
  const now = ist('2026-12-08T19:30:00');
  const r = decide(job('lockedfree_ledger.yml'), files({ lf: '2026-12-04' }), { screenDate: '2026-12-07', nowMs: now }, [done('2026-12-08T00:43:35Z')]);
  assert.equal(r.want, '2026-12-08');
  assert.equal(r.action, 'dispatch');
});

test('the ledger counts a session only from 17:00 IST, when the bars have settled', () => {
  const f = files({ lf: '2026-12-07' });
  assert.equal(decide(job('lockedfree_ledger.yml'), f, { screenDate: null, nowMs: ist('2026-12-08T16:45:00') }, []).action, 'ok');
  assert.equal(decide(job('lockedfree_ledger.yml'), f, { screenDate: null, nowMs: ist('2026-12-08T17:05:00') }, []).action, 'dispatch');
});

test('a weekend or a market holiday never asks for a session that did not trade', () => {
  // Saturday 5 Dec 2026, evening: the newest finished session is Friday 4 Dec.
  const r = decide(job('lockedfree_ledger.yml'), files({ lf: '2026-12-04' }), { screenDate: '2026-12-04', nowMs: ist('2026-12-05T20:00:00') }, []);
  assert.equal(r.want, '2026-12-04');
  assert.equal(r.action, 'ok');
});

test('the edition follows the screen: behind its price date it is dispatched, level with it nothing happens', () => {
  const now = ist('2026-12-08T10:30:00');
  assert.equal(decide(job('lockedfree_edition.yml'), files({ ed: ['2026-12-04.json'] }), { screenDate: '2026-12-07', nowMs: now }, []).action, 'dispatch');
  assert.equal(decide(job('lockedfree_edition.yml'), files(), { screenDate: '2026-12-07', nowMs: now }, []).action, 'ok');
});

test('Tripwire is dispatched only while the screen is the newest finished session; after 16:00 IST it would refuse, so it waits', () => {
  const f = files({ tw: '2026-12-04' });
  assert.equal(decide(job('tripwire_ledger.yml'), f, { screenDate: '2026-12-07', nowMs: ist('2026-12-08T11:00:00') }, []).action, 'dispatch');
  const late = decide(job('tripwire_ledger.yml'), f, { screenDate: '2026-12-07', nowMs: ist('2026-12-08T17:30:00') }, []);
  assert.equal(late.action, 'wait');
  assert.match(late.why, /would refuse/);
});

test('an unreadable screen is reported, never acted on', () => {
  const r = decide(job('lockedfree_edition.yml'), files(), { screenDate: null, nowMs: ist('2026-12-08T10:30:00') }, []);
  assert.equal(r.action, 'unknown');
});

test('a running or freshly started job is left alone', () => {
  const f = files({ lf: '2026-12-04' }), ctx = { screenDate: null, nowMs: ist('2026-12-08T19:30:00') };
  assert.equal(decide(job('lockedfree_ledger.yml'), f, ctx, [{ ...done('2026-12-08T13:00:00Z'), status: 'in_progress' }]).action, 'wait');
  const recent = new Date(ctx.nowMs - (QUIET_MIN - 5) * 60_000).toISOString();
  assert.equal(decide(job('lockedfree_ledger.yml'), f, ctx, [done(recent)]).action, 'wait');
  const older = new Date(ctx.nowMs - (QUIET_MIN + 5) * 60_000).toISOString();
  assert.equal(decide(job('lockedfree_ledger.yml'), f, ctx, [done(older)]).action, 'dispatch');
});

test('after the daily cap of catch-up runs a job that is still behind is reported as a fault, not dispatched again', () => {
  const now = ist('2026-12-08T22:00:00');
  const ours = Array.from({ length: MAX_PER_DAY }, (_, i) => done(`2026-12-08T1${i}:17:00Z`, 'workflow_dispatch', 'github-actions[bot]')).reverse();
  const r = decide(job('lockedfree_ledger.yml'), files({ lf: '2026-12-04' }), { screenDate: null, nowMs: now }, ours);
  assert.equal(r.action, 'capped');
  // Dispatches by a person, or on another day, do not count towards the cap.
  const mixed = [done('2026-12-08T14:15:00Z', 'workflow_dispatch', 'caakshayk1-boop'), done('2026-12-07T15:17:00Z', 'workflow_dispatch', 'github-actions[bot]')];
  assert.equal(decide(job('lockedfree_ledger.yml'), files({ lf: '2026-12-04' }), { screenDate: null, nowMs: now }, mixed).action, 'dispatch');
});

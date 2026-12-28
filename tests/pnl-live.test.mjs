// /api/pnl-live (worker/pnl-live.js): live open P&L beside the ledger, withheld unless every open position is priced.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPositions, liveBook, pnlLive } from '../worker/pnl-live.js';

const doc = { schema: 'paper-positions/1', bySym: {
  AAA: [{ id: 'a1', state: 'open', qty: 100, mark: { px: 50, day: '2026-12-24' } }, { id: 'a0', state: 'closed', qty: 10 }],
  BBB: [{ id: 'b1', state: 'open', qty: 40, held: 20, mark: { px: 200, day: '2026-12-24' } }],
} };
const brief = { site: 'tripwire', name: 'Tripwire', asOf: '2026-12-24', total: 1000, open: { n: 2, value: 300 } };
const now = Date.parse('2026-12-28T05:00:00Z'), today = Date.parse('2026-12-28T04:55:00Z') / 1000;

test('open positions use the shares still held and the ledger mark', () => {
  const list = openPositions(doc);
  assert.equal(list.length, 2);
  assert.deepEqual(list.find((p) => p.sym === 'BBB'), { sym: 'BBB', id: 'b1', shares: 20, mark: { px: 200, day: '2026-12-24' } });
});

test('marks every open position to a later session and adds only the move', () => {
  const v = liveBook(brief, openPositions(doc), { AAA: { px: 51, pt: today }, BBB: { px: 190, pt: today } }, now);
  assert.equal(v.complete, true); assert.equal(v.priced, 2);
  assert.equal(v.delta, 100 * 1 + 20 * -10);   // −100
  assert.equal(v.liveOpen, 200); assert.equal(v.liveTotal, 900); assert.equal(v.ledgerOpen, 300);
});

test('withholds the estimate when a price is missing, stale, split-sized or the counts disagree', () => {
  const list = openPositions(doc);
  assert.equal(liveBook(brief, list, { AAA: { px: 51, pt: today } }, now).liveOpen, null);
  const old = Date.parse('2026-12-24T09:00:00Z') / 1000;
  assert.equal(liveBook(brief, list, { AAA: { px: 51, pt: old }, BBB: { px: 190, pt: today } }, now).complete, false);
  assert.equal(liveBook(brief, list, { AAA: { px: 25, pt: today }, BBB: { px: 190, pt: today } }, now).complete, false);
  assert.equal(liveBook({ ...brief, open: { n: 3, value: 300 } }, list, { AAA: { px: 51, pt: today }, BBB: { px: 190, pt: today } }, now).sameSet, false);
});

test('the route joins briefs, positions and prices, and names a book it could not read', async () => {
  const saved = globalThis.caches; globalThis.caches = undefined;
  const pnlBrief = { schema: 'pnl-brief/1', site: 'tripwire', name: 'Tripwire', href: null, asOf: '2026-12-24', total: 1000, share: null, capital: null, r: 2, open: { n: 2, value: 300 }, booked: { n: 1, value: 700 }, read: 'x', reconciles: true, curve: [] };
  const get = async (url) => url.includes('tripwire') && url.endsWith('pnl.json') ? Response.json(pnlBrief) : url.includes('tripwire') ? Response.json(doc) : new Response('no', { status: 503 });
  const spark = async () => ({ out: { AAA: { px: 51, pt: today }, BBB: { px: 190, pt: today } } });
  try {
    const r = await pnlLive(null, { get, spark, nowMs: now });
    const j = await r.json();
    assert.equal(j.schema, 'pnl-live/1'); assert.deepEqual(j.missing, ['lockedfree']);
    assert.equal(j.books[0].liveOpen, 200); assert.equal(j.marketOpen, true);
  } finally { globalThis.caches = saved; }
});

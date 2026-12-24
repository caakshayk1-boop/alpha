import assert from 'node:assert/strict';
import test from 'node:test';
import { isBrief, readPnl } from '../worker/pnl.js';

const brief = (site, extra = {}) => ({ schema: 'pnl-brief/1', site, name: site, asOf: '2026-12-24', total: -116381.61, share: -1.16, r: null,
  open: { n: 14, value: -123105.46 }, booked: { n: 28, value: 6723.85 }, read: 'Down ₹1.16 lakh in all.', reconciles: true, curve: [['2026-12-24', -116381.61]], ...extra });
const reply = (body, ok = true) => ({ ok, json: async () => body });

test('a pnl-brief/1 passes; a wrong shape or a repaired figure does not', () => {
  assert.equal(isBrief(brief('lockedfree')), true);
  assert.equal(isBrief(brief('lockedfree', { total: '−1' })), false);
  assert.equal(isBrief(brief('lockedfree', { schema: 'x' })), false);
  assert.equal(isBrief(brief('lockedfree', { asOf: '24 Dec' })), false);
  assert.equal(isBrief(brief('lockedfree', { total: null })), true);
});

test('both books are read in order; one that fails is named as missing, never estimated', async () => {
  const get = async (url) => (url.includes('lockedfree') ? reply(brief('lockedfree')) : reply({}, false));
  const out = await readPnl(get);
  assert.equal(out.schema, 'pnl-books/1');
  assert.deepEqual(out.books.map((b) => b.site), ['lockedfree']);
  assert.deepEqual(out.missing, ['tripwire']);
});

test('a book answering for the other site is not accepted', async () => {
  const out = await readPnl(async () => reply(brief('tripwire')));
  assert.deepEqual(out.books.map((b) => b.site), ['tripwire']);
  assert.deepEqual(out.missing, ['lockedfree']);
});

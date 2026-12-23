import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFlows, flowMonths, signedCrore } from '../src/lib/flows.ts';
import worker from '../../../worker/index.js';
const clock = Date.parse('2026-12-02T11:00:00Z');
const report = (rows) => ({ ok: true, schema: 'tripwire-fiidii/1', rows });
const side = (net) => ({ buy: 500 + Math.max(net, 0), sell: 500 - Math.min(net, 0), net });
const row = (date, fii, dii) => ({ date, fii: side(fii), dii: side(dii) });

test('source snapshot has 10 of 19 Nov regular sessions; missing Dec is not zero', () => {
  const source = JSON.parse(readFileSync(new URL('../../../apps/tripwire/ledger/fiidii.json', import.meta.url)));
  // Reproducible even after NSE backfill: replay the exact ten published dates used for the coverage check.
  const dates = new Set(['03','06','09','11','12','13','17','18','23','27'].map((d) => `2026-11-${d}`));
  const rows = source.rows.filter((r) => dates.has(r.date));
  const originalEnd = rows.length === 10;
  const snap = originalEnd ? rows : [...dates].map((d, i) => row(d, i + 1, -i - 1));
  const out = flowMonths(parseFlows(report(snap)), clock);
  assert.equal(out.mtd.expected, 2);
  assert.equal(out.mtd.observed, 0);
  assert.deepEqual([out.mtd.fii, out.mtd.dii], [null, null]);
  assert.equal(out.last.expected, 19);
  assert.equal(out.last.observed, 10);
  assert.equal(out.last.latest, '2026-11-27');
  assert.equal(out.last.missing.length, 9);
  assert.ok(out.last.missing.includes('2026-11-30'));
  for (const nonRegular of ['2026-11-08', '2026-11-10', '2026-11-24']) assert.ok(!out.last.missing.includes(nonRegular));
  if (originalEnd) {
    assert.equal(out.last.fii, Math.round(rows.reduce((n, r) => n + r.fii.net, 0) * 100) / 100);
    assert.equal(out.last.dii, Math.round(rows.reduce((n, r) => n + r.dii.net, 0) * 100) / 100);
  }
});
test('IST close cutoff, zero versus missing, duplicate and cents rules', () => {
  const feed = parseFlows(report([row('2026-12-01', 5.27, -2.19), row('2026-12-02', -5.27, 1.2),
    row('2026-12-02', -5.27, 1.2), row('2026-12-03', 1, -1), row('2026-11-08', 2, 3)]));
  const before = flowMonths(feed, Date.parse('2026-12-02T10:29:00Z'));
  assert.equal(before.mtd.expected, 1);
  assert.equal(before.mtd.fii, 5.27);
  const after = flowMonths(feed, clock);
  assert.equal(after.mtd.observed, 2);
  assert.equal(after.mtd.fii, 0);
  assert.equal(after.mtd.dii, -.99);
  assert.equal(after.last.observed, 0);
  assert.equal(signedCrore(0), '0.00');
  assert.equal(signedCrore(-.99), '−0.99');
});
test('bad calendar dates, amounts and contradictory duplicates are withheld', () => {
  const malformed = row('2026-12-02', 11, 12); malformed.dii.net = 250;
  const feed = parseFlows(report([null, row('2026-11-31', 1, 2), row('2026-12-01', 1, 2), row('2026-12-01', 1, 3), malformed]));
  assert.deepEqual(feed.rows, []);
  assert.equal(parseFlows({ rows: [] }), null);
  assert.equal(parseFlows({ ...report([]), ok: false }), null);
});
test('month rollover does not claim a denominator without the NSE calendar', () => {
  const jan = flowMonths(parseFlows(report([row('2026-12-31', 1, -1), row('2027-01-01', 2, -2)])), Date.parse('2027-01-04T11:00Z'));
  assert.equal(jan.mtd.month, '2027-01');
  assert.equal(jan.mtd.expected, 2); assert.deepEqual(jan.mtd.missing, ['2027-01-04'], 'NSE/CMTR/78111 covers 2027: 1 and 4 January are sessions');
  const past = flowMonths(parseFlows(report([row('2027-12-31', 1, -1), row('2028-01-03', 2, -2)])), Date.parse('2028-01-04T11:00Z'));
  assert.equal(past.mtd.expected, null, 'no calendar for 2028 yet');
  assert.equal(jan.last.month, '2026-12');
  assert.equal(jan.last.dii, -1);
  const before = flowMonths(parseFlows(report([row('2026-12-01', 1, -1)])), Date.parse('2026-12-01T01:00Z'));
  assert.equal(before.mtd.expected, 0);
  assert.equal(before.mtd.fii, null);
});
test('same-origin worker relay only reads the published Tripwire endpoint and returns real errors', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, 'https://tripwire.askakshay.com/api/fiidii');
    return Response.json(report([row('2026-12-01', 2, -1)]));
  });
  const q = (method = 'GET') => new Request('https://alpha.askakshay.com/data/fiidii.json', { method });
  const res = await worker.fetch(q(), {});
  assert.equal(res.status, 200);
  assert.equal((await res.json()).rows[0].date, '2026-12-01');
  assert.equal((await worker.fetch(q('POST'), {})).status, 405);
  assert.equal(fetch.mock.callCount(), 1);
  fetch.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  const failed = await worker.fetch(q(), {});
  assert.equal(failed.status, 502);
  assert.equal((await failed.json()).ok, false);
});

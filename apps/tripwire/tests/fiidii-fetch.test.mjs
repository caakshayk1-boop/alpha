import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectFiidii, nextFile } from '../tools/fiidii.mjs';

const now = Date.parse('2026-12-02T09:20:00Z'); // before the 16:00 IST completed-session cutoff
const row = (date = '01-Dec-2026', otherDate = date, net = -119.36) => [
  { category: 'DII', date, buyValue: '16116.61', sellValue: '16235.97', netValue: net },
  { category: 'FII/FPI', date: otherDate, buyValue: '18270.23', sellValue: '17666.17', netValue: '604.06' },
];
const reply = (v) => Response.json(v);
const oldDay = { date: '2026-11-27', fii: { buy: 5, sell: 4, net: 1 }, dii: { buy: 1, sell: 2, net: -1 } };
const archive = { schema: 'tripwire-fiidii/1', source: 'NSE fixture', updated: '2026-11-28', rows: [oldDay] };
function sources(first, second) {
  const urls = [];
  return { urls, fetcher: async (url, init) => {
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(init.redirect, 'error');
    urls.push(url);
    return urls.length === 1 ? first(init.signal) : second(init.signal);
  } };
}
test('primary timeout falls back to the verified same-date official .in pair', async () => {
  const s = sources(() => { throw new Error('timed out'); }, () => reply(row()));
  const out = await collectFiidii({ ...s, now });
  assert.equal(out.day.date, '2026-12-01');
  assert.equal(out.day.fii.net, 604.06);
  assert.deepEqual(s.urls, ['https://www.nseindia.com/api/fiidiiTradeReact', 'https://www.nseindia.in/api/fiidiiTradeReact']);
  const file = nextFile(archive, out, '2026-12-02');
  assert.equal(file.rows.length, 2);
  assert.deepEqual(file.rows[0], oldDay);
  assert.equal(file.latestSource, s.urls[1]);
  assert.equal(nextFile(file, out, 'later'), null, 'same figures do not rewrite timestamps');
  assert.equal(archive.rows.length, 1);
});
test('a stale 200 tries the fallback, and two stale sources do not stamp old values today', async () => {
  const s = sources(() => reply(row('27-Nov-2026')), () => reply(row('30-Nov-2026')));
  const out = await collectFiidii({ ...s, now });
  assert.equal(out.day, null);
  assert.ok(out.issues[0].includes('2026-11-27; needs 2026-12-01'));
  assert.ok(out.issues[1].includes('2026-11-30; needs 2026-12-01'));
  assert.equal(nextFile(archive, out, '2026-12-02'), null);
});
test('mismatched dates and a buy/sell net discrepancy are refused', async () => {
  const s = sources(() => reply(row('01-Dec-2026', '30-Nov-2026')), () => reply(row('01-Dec-2026', '01-Dec-2026', -120)));
  const out = await collectFiidii({ ...s, now });
  assert.equal(out.day, null);
  assert.equal(out.issues.length, 2);
  assert.equal(nextFile(archive, out, '2026-12-02'), null);
});
test('no approved calendar and an exhausted time budget make no calls', async () => {
  const fetcher = async () => assert.fail('network not expected');
  assert.equal((await collectFiidii({ fetcher, now: Date.parse('2027-01-11T12:00Z') })).day, null);
  assert.equal((await collectFiidii({ fetcher, now, budgetMs: 0 })).day, null);
});
test('invalid on-disk shape never gets replaced', async () => {
  const s = sources(() => reply(row()), () => assert.fail('fallback not expected'));
  const result = await collectFiidii({ ...s, now });
  assert.throws(() => nextFile({ schema: 'unknown', rows: [] }, result, 'no'), /existing history is invalid/);
});

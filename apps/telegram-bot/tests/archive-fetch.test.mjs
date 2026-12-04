import test from 'node:test';
import assert from 'node:assert/strict';
import { getArchiveText } from '../worker.js';
import { archiveUrl, loadIndexArchives, marketRows, marketState } from '../scorecard.js';

const DAY = '2026-12-02';
const PREVIOUS = '2026-12-01';
const NOW = Date.parse(DAY + 'T11:30:00Z');
const URL = archiveUrl(DAY);
const csv = (day, close) => 'Index Name,Index Date,Closing Index Value\nNifty 50,' + day + ',' + close + '\n';

test('requests only the fixed dated NSE CSV, with manual redirects and its timeout', async () => {
  const fixture = csv(DAY, 25250);
  let calls = 0;
  const out = await getArchiveText(URL, async (url, init) => {
    calls++;
    const request = new Request(url, init);
    assert.equal(request.url, 'https://nsearchives.nseindia.com/content/indices/ind_close_all_02122026.csv');
    assert.equal(request.method, 'GET');
    assert.equal(request.redirect, 'manual');
    assert.ok(init.signal instanceof AbortSignal);
    // A browser UA, on purpose: NSE's archive host stalls bot user agents at connection level,
    // which is why every production archive read timed out before 4 Dec 2026.
    assert.deepEqual([...request.headers], [['accept', 'text/csv,*/*'], ['user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36']]);
    return new Response(fixture);
  });
  assert.equal(calls, 1);
  assert.equal(out, fixture);
});

test('rejects non-archive paths, alternate hosts, queries, and credentials before fetching', async () => {
  const wrong = [
    URL.replace('https:', 'http:'),
    URL.replace('nsearchives.nseindia.com', 'nseindia.com'),
    URL.replace('nsearchives.nseindia.com', 'nsearchives.nseindia.com.example'),
    URL.replace('/content/indices/', '/api/'),
    URL.replace('ind_close_all_', 'other_'),
    URL.replace('02122026', '2026-12-02'),
    URL.replace('https://', 'https://user@'),
    URL + '?v=2', URL + '#x',
  ];
  for (const url of wrong) {
    let called = false;
    await assert.rejects(getArchiveText(url, () => { called = true; }), /Unsupported NSE archive URL/);
    assert.equal(called, false, url);
  }
});

test('rejects every non-200 response before reading the body, including an official-host redirect', async () => {
  for (const status of [204, 206, 301, 302, 304, 403, 404, 503, 200]) {
    let read = false;
    await assert.rejects(getArchiveText(URL, async () => ({
      status, redirected: status === 200, headers: new Headers({ location: archiveUrl(PREVIOUS) }),
      text() { read = true; return csv(DAY, 25250); },
    })), /Unusable NSE archive response/);
    assert.equal(read, false, String(status));
  }
});

test('the actual archive parser restores previous-session comparisons; failures never substitute a date', async () => {
  const rows = new Map([[URL, csv(DAY, 25250)], [archiveUrl(PREVIOUS), csv(PREVIOUS, 25000)]]);
  const get = (u) => getArchiveText(u, async (href) => rows.has(href)
    ? new Response(rows.get(href))
    : new Response(null, { status: 404 }));
  const archive = await loadIndexArchives(get, NOW);
  const row = marketRows(marketState(null, archive, NOW), 'close')[0];
  assert.equal(row.date, DAY);
  assert.equal(row.official, true);
  assert.equal(row.px, 25250);
  assert.equal(row.previous, 25000);
  assert.ok(Math.abs(row.pct - 1) < 1e-12);

  rows.delete(archiveUrl(PREVIOUS));
  const missing = await loadIndexArchives(get, NOW);
  const without = marketRows(marketState(null, missing, NOW), 'close')[0];
  assert.equal(without.official, true);
  assert.equal(without.previous, null);
  assert.equal(without.pct, null);
});

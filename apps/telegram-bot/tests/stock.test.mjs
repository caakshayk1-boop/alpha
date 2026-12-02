import test from 'node:test';
import assert from 'node:assert/strict';
import { stockBrief, trend, trendVerdict, storiesFor } from '../stock.js';
import { handle } from '../commands.js';

const NOW = Date.parse('2026-11-19T10:00:00Z');
const closes = Array.from({ length: 60 }, (_, i) => 100 + i); // 100..159
const FEEDS = {
  'https://tripwire.askakshay.com/api/tick?s=INFY': { quotes: { INFY: { px: 160, prev: 158, pt:Date.parse('2026-11-19T09:55:00Z')/1000, live: false } } },
  'https://tripwire.askakshay.com/api/bars?s=INFY': { bars: { INFY: { t:closes.map((_,i)=> i===58?Date.parse('2026-11-18T03:45:00Z')/1000:i===59?Date.parse('2026-11-19T03:45:00Z')/1000:null), c: closes, h: closes.map((x) => x + 2), l: closes.map((x) => x - 2) } } },
  'https://tripwire.askakshay.com/api/rsi': {as_of:'2026-11-18', rows: { INFY: [44.1, 47.1, 43.1] } },
  'https://tripwire.askakshay.com/api/ledger': { ledger: { picks: [
    { id: 'a', engine: 'MOM', sym: 'INFY', asOf: '2026-11-01', rank: 2, score: 90, stop: 140 },
    { id: 'b', engine: 'QLT', sym: 'INFY', asOf: '2026-11-10', rank: 1, score: 80, stop: 150 },
    { id: 'c', engine: 'ST', sym: 'TCS', asOf: '2026-11-10', rank: 1, score: 80, stop: 1 }],
  outcomes: { a: { status: 'closed', pct: 5, r: 1.2, entry: 142, t1Hit: true }, b: { status: 'open', pct: -2, r: -0.4, entry: 150 } } } },
  'https://tripwire.askakshay.com/api/news': { events: [
    { eventClusterId: '1', headline: 'Infosys wins <deal>', publishedAt: '2026-11-18T10:00:00Z', canonicalUrl: 'https://n.example/1', sourceTitle: 'S', entities: [{ sym: 'INFY', name: 'Infosys Ltd.' }] },
    { eventClusterId: '2', headline: 'Infosys wins <deal>', publishedAt: '2026-11-18T09:00:00Z', entities: [{ sym: 'INFY' }] },
    { eventClusterId: '3', headline: 'Old story', publishedAt: '2026-10-01T10:00:00Z', entities: [{ sym: 'INFY' }] },
    { eventClusterId: '4', headline: 'Other company', publishedAt: '2026-11-18T10:00:00Z', entities: [{ sym: 'TCS' }] }] },
};
const deps = (over = {}, fail = []) => ({ getJSON: async (u) => { if (fail.includes(u) || !(u in { ...FEEDS, ...over })) throw new Error('HTTP 404'); return { ...FEEDS, ...over }[u]; } });

test('trend: range, returns and averages come only from the bars given', () => {
  const t = trend({ c: closes, h: closes.map((x) => x + 2), l: closes.map((x) => x - 2) });
  assert.equal(t.sessions, 60);
  assert.equal(t.hi, 161);
  assert.equal(t.lo, 98);
  assert.equal(t.w1, ((159 - 154) / 154) * 100);
  assert.equal(t.sma20, 149.5);
  assert.equal(t.sma50, 134.5);
  assert.equal(trend({ c: [1, 2, 3] }), null);
  assert.equal(trend({ c: closes.slice(-30) }).sma50, null, 'no 50-day average from 30 bars');
});

test('a full brief: price, trend, RSI, the stock\'s own picks newest first, de-duplicated recent news', async () => {
  const t = await stockBrief(deps(), 'infy', NOW);
  assert.match(t, /^<b>INFY<\/b> · Infosys Ltd\./);
  assert.match(t, /Price 160 · \+1\.27% vs 158 · delayed print 2026-11-19 15:25 IST/);
  assert.match(t, /Last 60 sessions: low 98 · high 161/);
  assert.match(t, /RSI 14 \(2026-11-18\): daily 44\.1 · weekly 47\.1 · monthly 43\.1/);
  const qlt = t.indexOf('QLT · picked 2026-11-10');
  const mom = t.indexOf('MOM · picked 2026-11-01');
  assert.ok(qlt > 0 && mom > qlt, 'newest pick first');
  assert.doesNotMatch(t, /ST · picked/, 'another stock\'s pick must not appear');
  assert.match(t, /closed · \+5\.00% since entry 142 · 1\.2 R · stop 140 · target 1 hit/);
  assert.equal((t.match(/Infosys wins &lt;deal&gt;/g) || []).length, 1, 'same headline once, escaped');
  assert.doesNotMatch(t, /Old story|Other company/);
  assert.doesNotMatch(t, /Fundamentals/, 'no fundamentals row without hub data');
});

test('a stock with no pick or news says so; failed feeds show n/a, never zero', async () => {
  const t = await stockBrief(deps({}, ['https://tripwire.askakshay.com/api/rsi', 'https://tripwire.askakshay.com/api/ledger', 'https://tripwire.askakshay.com/api/news']), 'INFY', NOW);
  assert.match(t, /RSI 14: n\/a/);
  assert.match(t, /n\/a \(ledger unavailable\)/);
  assert.match(t, /n\/a \(news feed unavailable\)/);
  const none = await stockBrief(deps({ 'https://tripwire.askakshay.com/api/ledger': { ledger: { picks: [], outcomes: {} } } }), 'INFY', NOW);
  assert.match(none, /Not picked by any Tripwire engine yet\./);
});

test('unknown or malformed symbols get a calm answer', async () => {
  assert.match(await stockBrief(deps(), 'ZZZ', NOW), /^No data for ZZZ\./);
  assert.match(await stockBrief(deps(), 'bad sym!', NOW), /^Usage: \/stock SYMBOL/);
  assert.match(await stockBrief(deps(), '', NOW), /^Usage: \/stock SYMBOL/);
});

test('a hub fundamentals line is added when the hub answers', async () => {
  const t = await stockBrief(deps({ 'https://alpha.askakshay.com/c/INFY.json': { row: { name: 'Infosys <Ltd>', sector: 'Technology', tier: 'large', fy: 'FY26', roce: 46.5, roe: 33.9, de: 0.1, rev_cagr: null } } }), 'INFY', NOW);
  assert.match(t, /^<b>INFY<\/b> · Infosys &lt;Ltd&gt;/);
  assert.match(t, /Fundamentals<\/b> \(Alpha hub, FY26\): Technology · large · ROCE 46\.5% · ROE 33\.9% · D\/E 0\.1 · Rev CAGR n\/a/);
});

test('/stock through the command handler uses the brief when it is wired in', async () => {
  const d = { ...deps(), stockBrief };
  assert.match(await handle('/stock infy', d), /Tripwire engine observations/);
  assert.match(await handle('/stock', d), /^Usage: \/stock SYMBOL/);
});

test('storiesFor: last 7 days, this stock only, newest first, max 3', () => {
  const ev = Array.from({ length: 5 }, (_, i) => ({ headline: 'H' + i, publishedAt: new Date(NOW - i * 3600e3).toISOString(), entities: [{ sym: 'INFY' }] }));
  assert.deepEqual(storiesFor(ev, 'INFY', NOW).map((e) => e.headline), ['H0', 'H1', 'H2']);
});

test('trend verdict: uptrend, downtrend, mixed and not-enough-history from the four checks', () => {
  const up = trendVerdict(trend({ c: closes }));
  assert.equal(up.label, 'Uptrend');
  assert.match(up.detail, /^4 of 4 positive: price above its 20-day average, above its 50-day average, 20-day above 50-day, up 15\.2% in 1 month$/);
  const down = trendVerdict(trend({ c: [...closes].reverse() }));
  assert.equal(down.label, 'Downtrend');
  assert.match(down.detail, /^0 of 4 positive: price below its 20-day average/);
  // rising for 50 sessions, then 10 falling: below the 20-day and down on the month, but still above the 50-day with the 20-day above it
  const mixed = trendVerdict(trend({ c: [...Array.from({ length: 50 }, (_, i) => 100 + 2 * i), ...Array.from({ length: 10 }, (_, i) => 198 - i * 3)] }));
  assert.equal(mixed.label, 'Mixed');
  assert.match(mixed.detail, /^2 of 4 positive: price below its 20-day average, above its 50-day average, 20-day above 50-day, down 2\.8% in 1 month$/);
  const short = trendVerdict(trend({ c: closes.slice(-30) }));
  assert.equal(short.label, 'Not enough history', 'without a 50-day average only 2 checks are possible');
  assert.equal(short.detail, 'only 2 of 4 checks possible');
  assert.equal(trendVerdict(trend({ c: closes.slice(-10) })).label, 'Not enough history');
  assert.equal(trendVerdict(null), null);
});
test('the /stock brief shows the verdict right after the price, and n/a when there are no bars', async () => {
  const t = await stockBrief(deps(), 'INFY', NOW);
  const lines = t.split('\n');
  assert.match(lines[1], /^Price /);
  assert.match(lines[2], /^Trend: <b>Uptrend<\/b> \(4 of 4 positive/);
  const none = await stockBrief(deps({}, ['https://tripwire.askakshay.com/api/bars?s=INFY']), 'INFY', NOW);
  assert.match(none, /Trend: n\/a \(no daily bars from Tripwire\)/);
});

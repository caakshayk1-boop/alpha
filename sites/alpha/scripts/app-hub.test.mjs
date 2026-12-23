// The Alpha app's rules (src/app-hub/rules.ts): every card, trip, news match and story slide is decided here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLite, parseNews, makeMatcher, tripState, parseTrips, feedCards, storySlides, breadth, sectors, search, editionOf, fmt, quoteOf, todayNews } from '../src/app-hub/rules.ts';
import { closeBasis, quoteBasis, followIntraday, intradayCaption } from '../src/app-hub/trust.ts';

const cols = ['sym', 'name', 'sector', 'tier', 'price', 'r1d', 'r1m', 'pe', 'roce', 'comp', 'mcap', 'price_as_of', 'price_flagged_stale', 'q', 'g', 'v', 'tech', 'risk_level', 'vet_status', 'next_earnings'];
const row = (sym, name, sector, price, r1d, mcap, next = null) => [sym, name, sector, 'large', price, r1d, 1, 20, 15, 60, mcap, '2026-12-04', false, 70, 60, 50, 40, 'LOW', 'cleared', next];
const lite = { as_of: '2026-12-04', cols, rows: [
  row('TCS', 'Tata Consultancy Services', 'Technology', 2600, 4.6, 940000, '2026-12-10'),
  row('INFY', 'Infosys', 'Technology', 1500, -1, 600000),
  row('HDFCBANK', 'HDFC Bank', 'Financial Services', 1700, 0.5, 1300000),
  row('SBIN', 'State Bank of India', 'Financial Services', 800, -2.5, 700000),
  row('TINY', 'Tiny Widgets', 'Industrials', 10, 9, 300),
  ['BAD'], null,
] };
const { stocks } = parseLite(lite);

test('parseLite reads columns by name and skips broken rows', () => {
  assert.equal(stocks.length, 5);
  assert.equal(stocks[0].next, '2026-12-10');
  assert.equal(parseLite({ cols: ['name', 'sym'], rows: [['Infosys', 'INFY']] }).stocks[0].sym, 'INFY');
  assert.deepEqual(parseLite(null).stocks, []);
});

test('parseNews keeps only dated https stories, newest first', () => {
  const n = parseNews([{ title: 'a', link: 'https://x/a', published: '2026-12-07T01:00:00Z' }, { title: 'b', link: 'javascript:alert(1)', published: '2026-12-07T02:00:00Z' }, { title: 'c', link: 'https://x/c', published: '2026-12-07T03:00:00Z' }, { title: 'd', link: 'https://x/d' }]);
  assert.deepEqual(n.map((x) => x.title), ['c', 'a']);
});

test('news matcher: tickers and big-company names, never common words alone', () => {
  const m = makeMatcher(stocks);
  assert.deepEqual(m({ title: 'Infosys wins a large deal' }), ['INFY']);
  assert.deepEqual(m({ title: 'HDFCBANK shares rise' }), ['HDFCBANK']);
  assert.deepEqual(m({ title: 'State Bank of India raises rates' }).includes('SBIN'), true);
  assert.deepEqual(m({ title: 'India grows faster than expected' }), []);
  assert.deepEqual(m({ title: 'Tiny Widgets results' }), [], 'below ₹20,000 cr: not matched by name');
});

test('trips go off by their own rule', () => {
  assert.equal(tripState({ kind: 'above', level: 100 }, 101, 0).hit, true);
  assert.equal(tripState({ kind: 'above', level: 100 }, 99, 0).hit, false);
  assert.equal(tripState({ kind: 'below', level: 100 }, 100, 0).hit, true);
  assert.equal(tripState({ kind: 'move', level: 3 }, 10, -3.2).hit, true);
  assert.equal(tripState({ kind: 'move', level: 3 }, 10, null).known, false);
  assert.equal(tripState({ kind: 'above', level: 100 }, null, null).known, false);
  assert.equal(parseTrips([{ id: 'a', sym: 'TCS', kind: 'above', level: 5 }, { id: 'b', sym: 'TCS', kind: 'sideways', level: 5 }, { id: 'c', sym: 'TCS', kind: 'below', level: -1 }]).length, 1);
});

test('live prices win over the screen close', () => {
  const live = new Map([['INFY', { px: 1520, prev: 1500, pct: 1.33, t: 1 }]]);
  assert.deepEqual(quoteOf(stocks[1], live.get('INFY')).px, 1520);
  assert.equal(quoteOf(stocks[1], undefined).px, 1500);
  const b = breadth(stocks, live);
  assert.deepEqual([b.up, b.down], [4, 1]);
});

test('sectors need five companies before they are shown', () => {
  assert.deepEqual(sectors(stocks, new Map()), []);
});

test('feed ranks a tripped trip first, then big moves, then results', () => {
  const now = Date.parse('2026-12-07T12:00:00Z');
  const cards = feedCards({ watch: ['TCS', 'INFY', 'SBIN'], trips: [{ id: 't', sym: 'INFY', kind: 'below', level: 1600, made: 0 }], stocks: new Map(stocks.map((s) => [s.sym, s])), live: new Map(), news: [], match: () => [], now });
  assert.deepEqual(cards.map((c) => c.kind), ['trip', 'mover', 'mover', 'results']);
  assert.equal(cards[1].sym, 'TCS');
});

test('story: brief first, sectors skipped when too few, your names included', () => {
  const s = storySlides({ now: Date.parse('2026-12-07T02:00:00Z'), nifty: { px: 25000, pct: 0.5 }, stocks, live: new Map(), watch: ['TCS'], world: [], news: [] });
  assert.equal(s[0].kind, 'open');
  assert.equal(s[0].title, 'Morning brief');
  assert.ok(!s.some((x) => x.kind === 'sectors'));
  assert.ok(s.some((x) => x.kind === 'yours'));
});

test('editions follow IST', () => {
  assert.equal(editionOf(Date.parse('2026-12-07T03:00:00Z')), 'Morning'); // 08:30 IST
  assert.equal(editionOf(Date.parse('2026-12-07T08:00:00Z')), 'Midday'); // 13:30 IST
  assert.equal(editionOf(Date.parse('2026-12-07T10:30:00Z')), 'Evening'); // 16:00 IST
});

test('search: exact symbol, then prefix, then name', () => {
  assert.equal(search(stocks, 'tcs')[0].sym, 'TCS');
  assert.equal(search(stocks, 'state')[0].sym, 'SBIN');
  assert.deepEqual(search(stocks, '  '), []);
});

test('formats never print NaN', () => {
  assert.equal(fmt.pct(NaN), '—');
  assert.equal(fmt.pct(-1.234), '−1.23%');
  assert.equal(fmt.cr(940000), '₹9.40 lakh cr');
});

test('Today ranks named Indian companies and local market developments before global macro', () => {
  const n = parseNews([
    { title: 'A US mansion sets a listing record', link: 'https://x/home', published: '2026-12-10T06:00:00Z' },
    { title: 'Fed rates move global bond yields', link: 'https://x/fed', published: '2026-12-10T05:00:00Z' },
    { title: 'RBI reviews repo rate', link: 'https://x/rbi', published: '2026-12-10T04:00:00Z' },
    { title: 'Infosys wins a large deal', link: 'https://x/infy', published: '2026-12-10T03:00:00Z' },
  ]);
  assert.deepEqual(todayNews(n, makeMatcher(stocks)).map(x => x.link), ['https://x/infy', 'https://x/rbi', 'https://x/fed']);
  assert.deepEqual(todayNews(n, makeMatcher(stocks), Date.parse('2026-12-14T06:00:00Z')), []);
});

test('price basis distinguishes delayed quotes, prior session and distinct published screen closes', () => {
  const trade = Date.parse('2026-12-09T09:59:00Z') / 1000;
  assert.match(quoteBasis(trade, '2026-12-10'), /^Older delayed quote .*15:29 IST .*Yahoo Finance/);
  assert.match(quoteBasis(trade, '2026-12-09'), /^Delayed quote /);
  assert.match(quoteBasis(null), /time not reported/);
  assert.match(closeBasis('2026-12-09', '2026-12-10'), /^Older screen close/);
  assert.equal(closeBasis('2026-12-09', '2026-12-09'), 'Published screen close · 9 Dec 2026 · Alpha screen');
  assert.match(closeBasis('2026-12-09', '2026-12-09', true), /^Older screen close/);
  assert.match(closeBasis(null), /date not reported/);
});

test('repeat symbols, syndicated headlines, tracking links and alerts appear once', () => {
  const stocks = parseLite({cols, rows: [lite.rows[0], [...lite.rows[0]], lite.rows[1]]}).stocks;
  assert.deepEqual(stocks.map(s => s.sym), ['TCS', 'INFY']);
  const event = (title, url, day) => ({title, link: 'https://example.org/' + url, published: '2026-12-' + day + 'T12:00:00Z'});
  const news = parseNews([event('First', 'x?id=1', 12), event('Latest', 'x?id=1&utm_campaign=test#headline', 17),
    event(' latest  ', 'other', 16), event('Different', 'x?id=2', 14)]);
  assert.deepEqual(news.map(n => n.title), ['Latest', 'Different']);
  const trip = {id:'a',sym:'TCS',kind:'above',level:20,made:123};
  assert.equal(parseTrips([trip,{...trip,id:'b'},{...trip,id:'c',level:21}]).length, 2);
});

test('the open one-day chart follows newer quotes without duplicate minutes or mixed sessions', () => {
  const t = Date.parse('2026-12-22T10:05:00+05:30')/1000;
  const start = { t:[t-60,t], c:[100,101], prev:99 };
  const tick = { t:t+12, px:101.01, prev:99 };
  const now = followIntraday(start, tick);
  assert.deepEqual(now.c,[100,101.01]);
  assert.deepEqual(now.t,[t-60,t+12]);
  assert.deepEqual(start.c,[100,101]);
  const later = followIntraday(now, {...tick,t:t+75,px:102});
  assert.deepEqual(later.c,[100,101.01,102]);
  assert.equal(followIntraday(later,tick),later);
  assert.equal(followIntraday(later,{...tick,t:t+86400}),later);
  assert.equal(followIntraday(later,{...tick,t:t+90,px:0}),later);
  assert.match(intradayCaption(later.t.at(-1)),/1-minute bars · 22 Dec.*10:06 IST/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseTicker, quoteMeta, quoteText, changeText, tickerDate, quickDate } from '../src/components/market-ticker.mjs';

const NOW = Date.parse('2026-12-03T06:00:00Z');
const schema = 'askakshay-market-ticker/1';
const q = { id:'nifty', value:25543.5, change:-1.24, asOf:'2026-12-03T05:45:00Z', basis:'Delayed quote', source:'Existing provider', unit:'points', decimals:2 };
const m = { asOf:'2026-12-02', coverage:980, total:990, up:[], down:[] };
test('only recognised dated prices are shown; malformed and future quotes stay missing', () => {
  assert.equal(normaliseTicker({schema:'legacy',quotes:[]},NOW),null);
  const out = normaliseTicker({schema, quotes:[q, {...q,id:'vix',asOf:'2026-02-30'}, {...q,id:'gold',asOf:'2026-12-04'}, {...q,id:'usdidr',value:null}, {...q,id:'unknown'}, {...q,id:'silver',source:''}], movers:m},NOW);
  assert.deepEqual([...out.quotes.keys()],['nifty']);
  assert.match(quoteMeta(out.quotes.get('nifty'),NOW), /Delayed quote · Existing provider · 3 Dec 2026, 11:15 IST/);
  assert.equal(quoteText(out.quotes.get('nifty')), '25,543.50');
  assert.equal(quickDate(out.quotes.get('nifty'), NOW), '3 Dec');
  assert.equal(changeText(-1.24), '−1.24%');
  assert.equal(changeText(0), '0.00%');
  assert.equal(changeText(null), '');
});
test('ranks healthy dated movers with explicit signs and coverage and caps each list at five', () => {
  const rows = [0,1,2,3,4,5,6].map(i => ({symbol:'TEST'+i,change:i}));
  const out = normaliseTicker({schema,quotes:[],movers:{...m, up:[...rows,{symbol:'TEST6',change:9},{symbol:'<svg>',change:14}],down:rows.map(r=>({...r, change:-r.change}))}}, NOW);
  assert.deepEqual(out.movers.up.map(r=>[r.symbol,r.change]), [['TEST6',9],['TEST5',5],['TEST4',4],['TEST3',3],['TEST2',2]]);
  assert.deepEqual(out.movers.down.map(r=>r.change), [-6,-5,-4,-3,-2]);
  assert.equal(tickerDate(out.movers.asOf),'2 Dec 2026');
  assert.equal(normaliseTicker({schema,quotes:[],movers:{...m, coverage:991}},NOW).movers,null);
});
test('does not repaint an old or undated source as now', () => {
  const out = normaliseTicker({schema, quotes:[{...q,asOf:'2026-11-25',basis:'Live'}]},NOW);
  const saved=out.quotes.get('nifty');
  assert.equal(quickDate(saved, NOW), 'Stale · 25 Nov');
  assert.match(quoteMeta(saved,NOW),/^Stale quote · Delayed quote · Existing provider · 25 Nov 2026$/);
  assert.equal(quoteMeta(null,NOW),'Unavailable');
});
test('a vendor live claim is rewritten by the session: a delayed quote in-session, the published close out of it', () => {
  const live = {...q, basis:'Live'};
  // NOW is Thu 3 Dec 2026, 11:30 IST — the session is open.
  assert.equal(normaliseTicker({schema, quotes:[live]}, NOW).quotes.get('nifty').basis, 'Delayed quote');
  // Sunday 6 Dec 2026, 10:00 IST — the market is shut; the same number is Friday's close.
  const sunday = Date.parse('2026-12-06T04:30:00Z');
  const closed = normaliseTicker({schema, quotes:[{...live, asOf:'2026-12-04T10:00:00Z'}]}, sunday);
  assert.equal(closed.quotes.get('nifty').basis, 'Published close');
  assert.match(quoteMeta(closed.quotes.get('nifty'), sunday), /Published close · Existing provider · 4 Dec 2026, 15:30 IST/);
});

test('manually opens only recognised HTTPS source locations for an unavailable number', () => {
  const good = 'https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RBRTE&f=D';
  const out = normaliseTicker({schema, quotes:[{id:'brent', value:null, source:'EIA', sourceUrl:good},
    {id:'gold', value:null, source:'Invalid', sourceUrl:'javascript:alert(1)'},
    {id:'silver', value:null, source:'Invalid',sourceUrl:'https://www.eia.gov.other.test/path'},
    {id:'usdinr',value:null,source:'Invalid',sourceUrl:good+'&other=path'}]}, NOW);
  assert.equal(out.quotes.get('brent').sourceUrl, good);
  assert.equal(out.quotes.get('brent').value, null);
  assert.equal(out.quotes.has('gold'), false);
  assert.equal(out.quotes.has('silver'), false);
  assert.equal(out.quotes.has('usdinr'), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { CBUAE_USD_AED_POLICY_MIDPOINT, ECB_TICKER_XML, ecbTickerRows, parseEcbReferenceXml, readMarketTickerFx } from '../worker/market-ticker-fx.mjs';

import { makeMarketTicker } from '../worker/market-ticker.mjs';

const xml = '<?xml version="1.0"?><gesmes:Envelope xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref"><Cube>'
  + '<Cube time="2026-12-02"><Cube currency="USD" rate="1.0856"/><Cube rate="100.949" currency="INR"/><Cube currency="IDR" rate="19988.12"/><Cube currency="MYR" rate="4.5194"/><Cube currency="JPY" rate="180"/></Cube>'
  + "<Cube time='2026-12-01'><Cube currency='USD' rate='1.0907'/><Cube currency='INR' rate='100.8933'/><Cube currency='IDR' rate='20026.07'/><Cube currency='MYR' rate='4.5079'/></Cube>"
  + '</Cube></gesmes:Envelope>';
const rows = parseEcbReferenceXml(xml);
const byKey = Object.fromEntries(ecbTickerRows(rows).map((x) => [x.key, x]));
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, [actual, expected]);

test('parses exchange-published working-day rows verbatim, no inferred AED quote', () => {
  assert.deepEqual(rows, [
    { asOf: '2026-12-02', rates: { USD: 1.0856, INR: 100.949, IDR: 19988.12, MYR: 4.5194 } },
    { asOf: '2026-12-01', rates: { USD: 1.0907, INR: 100.8933, IDR: 20026.07, MYR: 4.5079 } },
  ]);
});

test('six orientations and comparison use quote per base and two aligned ECB dates', () => {
  const v = { USDINR: 100.949 / 1.0856, MYRINR: 100.949 / 4.5194, USDIDR: 19988.12 / 1.0856,
    AEDINR: 100.949 / 1.0856 / 3.6725, INRIDR: 19988.12 / 100.949, MYRIDR: 19988.12 / 4.5194 };
  assert.deepEqual(Object.keys(byKey), Object.keys(v));
  for (const [k, n] of Object.entries(v)) {
    near(byKey[k].value, n);
    assert.equal(byKey[k].asOf, '2026-12-02');
    assert.equal(byKey[k].previousAsOf, '2026-12-01');
    assert.equal(byKey[k].unit, byKey[k].quote + ' per ' + byKey[k].base);
  }
  near(byKey.USDINR.changePct, ((100.949 / 1.0856) / (100.8933 / 1.0907) - 1) * 100);
  assert.equal(byKey.USDIDR.basis, 'ecb-derived-reference');
});

test('AED is optional and explicitly a policy midpoint cross, never source spot', () => {
  near(CBUAE_USD_AED_POLICY_MIDPOINT, 3.6725);
  assert.equal(byKey.AEDINR.basis, 'ecb-cbuae-policy-cross');
  assert.match(byKey.AEDINR.source, /USD peg midpoint/);
  assert.match(byKey.AEDINR.policySourceUrl, /centralbank\.ae/);
  assert.ok(!ecbTickerRows(rows,{ includeAed: false }).some((x) => x.key === 'AEDINR'));
});

test('does not carry a missing current leg from a past date or fabricate a missing comparison', () => {
  let incomplete = [
    { asOf: '2026-12-02', rates: { INR: 100.949, MYR: 4.5194, IDR: 0 } },
    rows[1],
  ];
  assert.deepEqual(ecbTickerRows(incomplete).map((x) => x.key), ['MYRINR']);
  incomplete = [rows[0], { asOf: '2026-12-01', rates: { INR: 100.8933, IDR: Infinity } }];
  const out = ecbTickerRows(incomplete);
  assert.equal(out.length, 6);
  assert.ok(out.every((x) => x.previous === null && x.previousAsOf === null && x.changePct === null));
});

test('XML fails closed on non-ECB markup, entity declarations, invalid or duplicate rates', () => {
  assert.deepEqual(parseEcbReferenceXml('<html><Cube time="2026-12-02"/></html>'), []);
  assert.deepEqual(parseEcbReferenceXml('<!DOCTYPE x [<!ENTITY ext SYSTEM "file:///etc/passwd">]>' + xml), []);
  const invalid = xml.replace('rate="1.0856"', 'rate="-1"').replace('rate="4.5194"/>','rate="4.5194"/><Cube currency="MYR" rate="4.6000"/>');
  const current = parseEcbReferenceXml(invalid)[0];
  assert.equal(current.rates.USD, undefined);
  assert.equal(current.rates.MYR, undefined);
  assert.equal(current.rates.INR, 100.949);
});

test('old publication dates stay explicit; excludes future or ambiguous dates without substitute values', () => {
  assert.deepEqual(ecbTickerRows([rows[0], rows[0], rows[1]]), []);
  assert.ok(ecbTickerRows([rows[0], rows[1], rows[1]]).every((x) => x.previous === null));
  const past = ecbTickerRows(rows, { maxAsOf: '2026-12-01' });
  assert.ok(past.length && past.every((x) => x.asOf === '2026-12-01' && x.previousAsOf === null));
  assert.deepEqual(ecbTickerRows(rows, { maxAsOf: '2026-11-31' }), []);
});

const edge = () => {
  const store = new Map(), jobs = [];
  return {
    store,
    cache: { match: async k => store.get(k)?.clone(), put: async (k, res) => { store.set(k, res.clone()); } },
    ctx: { waitUntil(promise) { jobs.push(promise); } },
    settle: async () => { await Promise.all(jobs.splice(0)); },
  };
};
const at = (d, time='12:00:00') => new Date(d+'T'+time+'Z');
const laterXml = xml.replaceAll('2026-12-02', '2026-12-03').replaceAll('2026-12-01', '2026-12-02')
  .replace('rate="1.0856"', 'rate="1.1100"');
const reply = body => new Response(body, { headers: { 'content-type': 'text/xml' } });

test('one bounded anonymous, non-redirected official origin provides all six rates; no alternate provider', async () => {
  let calls = 0;
  const found = await readMarketTickerFx({ now: at('2026-12-03'), fetcher: async (u, init) => {
    calls++;
    assert.equal(u,ECB_TICKER_XML);
    assert.equal(init.redirect,'manual');
    assert.ok(init.signal instanceof AbortSignal);
    assert.deepEqual(init.headers,{accept:'application/xml, text/xml'});
    return reply(laterXml);
  }});
  assert.equal(calls,1);
  assert.equal(found.state,'reference');
  assert.equal(found.rows.length,6);
  assert.ok(found.rows.every(s=>s.asOf==='2026-12-03'&&s.previousAsOf==='2026-12-02'));
});

test('timeout never blocks healthy index and movers; the explicitly dated seed gives way to recovered same-source cache', async () => {
  const e=edge(), later=at('2026-12-03','17:00:00');
  const goodScreen={as_of:'2026-12-02',cols:['sym','r1d','price_as_of'],rows:[['AAA',3,'2026-12-02']]};
  const assets={ASSETS:{fetch:async ()=>Response.json(goodScreen)}};
  const req=new Request('https://alpha.askakshay.com/api/market-ticker');
  const indices=()=>({quotes:[{id:'nifty',price:25000,at:Date.parse('2026-12-03T10:00:00Z')/1000}]});
  let completeOrigin;
  const waiting = new Promise((resolve,reject)=>{completeOrigin={resolve,reject};});
  const first=await makeMarketTicker(req,assets,e.ctx,{now:later,cache:e.cache,indices,fetch:()=>waiting});
  const firstData=await first.json();
  assert.match(first.headers.get('cache-control'),/s-maxage=60/);
  assert.equal(firstData.movers.coverage,1);
  assert.equal(firstData.quotes[0].value,25000);
  assert.equal(firstData.quotes[3].asOf,'2026-12-02');
  assert.match(firstData.quotes[3].basis,/published fallback/);
  completeOrigin.reject(new DOMException('source deadline reached','TimeoutError'));
  await e.settle();
  for(const k of e.store.keys()) if(k.includes('__askakshay_ticker_')) e.store.delete(k);
  let calls=0;
  const fetcher= async ()=>{calls++; return reply(laterXml);};
  const cold = await readMarketTickerFx({now:later,cache:e.cache,waitUntil:e.ctx.waitUntil,fetcher});
  assert.equal(cold.state,'published-fallback');
  await e.settle();
  const warm = await readMarketTickerFx({now:at('2026-12-03','17:03:00'),cache:e.cache,waitUntil:e.ctx.waitUntil,fetcher});
  assert.equal(warm.state,'reference');
  assert.ok(warm.rows.every(r=>r.asOf==='2026-12-03'));
  assert.equal(calls,1);
  const recovered=await (await makeMarketTicker(req,assets,e.ctx,{now:later,cache:e.cache,indices,fetch:fetcher})).json();
  assert.ok(recovered.quotes.slice(3,9).every(r=>r.asOf==='2026-12-03'&&!r.basis.includes('fallback')));
  assert.ok(recovered.quotes.find(r=>r.id==='aedinr').policySourceUrl);
});

test('failed checks preserve a proven last-good reading; out-of-order origin responses do not rewind it', async () => {
  const e=edge();
  await readMarketTickerFx({now:at('2026-12-03'),cache:e.cache,fetcher:async()=>reply(laterXml)});
  const aged=await readMarketTickerFx({now:at('2026-12-04'),cache:e.cache,waitUntil:e.ctx.waitUntil,fetcher:async()=>reply(xml)});
  assert.equal(aged.state,'last-good');
  assert.ok(aged.rows.every(r=>r.asOf==='2026-12-03'));
  await e.settle();
  const again=await readMarketTickerFx({now:at('2026-12-04'),cache:e.cache,fetcher:async()=>{throw Error('outage');}});
  assert.equal(again.state,'last-good');
  assert.deepEqual(again.rows,aged.rows);
});

test('official cold seed can bridge a weekend but expires after four calendar days; never fills a future gap', async () => {
  const fetcher=async(_,opt)=>{opt.signal.throwIfAborted();};
  const deadline=()=>AbortSignal.abort(new DOMException('deadline','TimeoutError'));
  const Sunday=await readMarketTickerFx({now:at('2026-12-06'),fetcher,deadline});
  assert.equal(Sunday.state,'published-fallback');
  assert.ok(Sunday.rows.every(r=>r.asOf==='2026-12-02'));
  assert.equal((await readMarketTickerFx({now:at('2026-12-06','23:56:59'),fetcher,deadline})).state,'published-fallback');
  assert.equal((await readMarketTickerFx({now:at('2026-12-06','23:57:00'),fetcher,deadline})).state,'unavailable');
  for (const d of ['2026-12-01','2026-12-07']) {
    const empty=await readMarketTickerFx({now:at(d),fetcher,deadline});
    assert.deepEqual(empty,{state:'unavailable',rows:[]});
  }
});

test('ambiguous or oversized responses fail closed; never combine a partial latest day with older rates', async () => {
  const e=edge();
  const later=at('2026-12-07');
  const wrong=xml.replaceAll('2026-12-02','2026-12-07').replace('currency="USD" rate="1.0856"','currency="JPY" rate="1.0856"');
  const badBodies=[wrong,'<html>proxy fallback</html>','x'.repeat(128001)+laterXml];
  for(const body of badBodies) {
    const val=await readMarketTickerFx({now:later,cache:e.cache,fetcher:async()=>reply(body)});
    assert.deepEqual(val,{state:'unavailable',rows:[]});
    assert.equal(e.store.size,0);
  }
});

test('a redirect containing valid-looking XML is not followed or trusted', async () => {
  let calls = 0;
  const out = await readMarketTickerFx({now:at('2026-12-07'),fetcher:async (u, init)=>{
    assert.equal(u,ECB_TICKER_XML);
    assert.equal(init.redirect,'manual');
    calls++;
    return new Response(laterXml.replaceAll('2026-12-03','2026-12-07'),{status:302,headers:{location:'https://example.com/fx'}});
  }});
  assert.equal(calls,1);
  assert.deepEqual(out,{state:'unavailable',rows:[]});
});

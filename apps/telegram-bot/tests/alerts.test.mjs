import test from 'node:test';
import assert from 'node:assert/strict';
import { isQuiet, isMarketHours, ledgerAlerts, gateAlerts, watchAlerts, alertMessage } from '../alerts.js';

const at = (iso) => Date.parse(iso);
test('quiet hours are 23:00-07:30 Malaysia time; the market window is Mon-Fri 11:45-18:00 MYT', () => {
  assert.equal(isQuiet(at('2026-11-19T15:00:00Z')), true, '23:00 MYT');
  assert.equal(isQuiet(at('2026-11-19T23:29:00Z')), true, '07:29 MYT');
  assert.equal(isQuiet(at('2026-11-19T23:30:00Z')), false, '07:30 MYT');
  assert.equal(isQuiet(at('2026-11-19T14:59:00Z')), false, '22:59 MYT');
  assert.equal(isMarketHours(at('2026-11-19T03:45:00Z')), true, '11:45 MYT Thursday');
  assert.equal(isMarketHours(at('2026-11-19T03:44:00Z')), false);
  assert.equal(isMarketHours(at('2026-11-19T09:59:00Z')), true, '17:59 MYT');
  assert.equal(isMarketHours(at('2026-11-19T10:00:00Z')), false, '18:00 MYT');
  assert.equal(isMarketHours(at('2026-11-21T04:00:00Z')), false, 'Saturday');
});

const P = (id, sym, engine = 'MOM', rank = 1) => ({ id, sym, engine, rank, score: 90, asOf: '2026-11-18', stop: 100 });
const ledger = (picks, outcomes) => ({ ledger: {days:[{asOf:'2026-11-18'}],updated:'2026-11-19T04:55:00Z',picks,outcomes} });

test('ledger: the first run records a baseline and says nothing', () => {
  const r = ledgerAlerts(null, ledger([P('a', 'TCS')], { a: { status: 'open' } }));
  assert.deepEqual(r.lines, []);
  assert.deepEqual(r.snap, {version:2,through:'2026-11-18',updated:at('2026-11-19T04:55:00Z'),ids:['a'],out:{a:['open',0]}});
});
test('ledger: target 1, close and a new pick are each reported once', () => {
  const prev = {version:2,through:'2026-11-17',updated:at('2026-11-18T04:55:00Z'),ids: ['a', 'b'], out: { a: ['open', 0], b: ['open', 0] } };
  const now = ledger([P('a', 'TCS'), P('b', 'INFY', 'QLT'), P('c', 'WIPRO', 'ST', 3)], {
    a: { status: 'open', t1Hit: true, pct: 8.5, entry: 100, r: 1.1 },
    b: { status: 'closed', reason: 'Stop', pct: -4, r: -1 },
    c: { status: 'pending' },
  });
  const r = ledgerAlerts(prev, now);
  assert.equal(r.lines.length, 3);
  assert.match(r.lines.find((x) => /new engine observation/.test(x)), /WIPRO.*ST rank 3/);
  assert.match(r.lines.find((x) => /target 1/.test(x)), /TCS.*\+8\.50% since entry 100 · 1\.1 R · stop 100/);
  assert.match(r.lines.find((x) => /closed/.test(x)), /INFY.*Stop · -4\.00% · -1 R/);
  const again = ledgerAlerts(r.snap, now);
  assert.deepEqual(again.lines, [], 'same ledger, no second alert');
});
test('ledger: a big day of new picks is one summary line, skipped and void are silent', () => {
  const picks = Array.from({ length: 15 }, (_, i) => P('p' + i, 'S' + i, ['MOM', 'QLT', 'ST'][i % 3], (i % 5) + 1));
  const r = ledgerAlerts({version:2,through:'2026-11-17',updated:at('2026-11-18T04:55:00Z'),ids:[],out:{}}, ledger(picks, { p0: { status: 'skipped' }, p1: { status: 'void' } }));
  assert.equal(r.lines.length, 1);
  assert.match(r.lines[0], /15 new engine observations \(MOM 5, QLT 5, ST 5\); rank 1: S0, S5, S10/);
});

const now=at('2026-11-19T05:00:00Z');
test('gate: requires both dates, ignores repeats or regressed days, and labels the new session',()=>{
 const prev={date:'2026-11-17',on:false,syms:[]}, data={gate:{date:'2026-11-18',on:true},data_through:'2026-11-18',signals:[{sym:'INFY'},{sym:'INFY'}]};
 assert.deepEqual(gateAlerts(null,data,now).lines,[]);
 const actual=gateAlerts(prev,data,now);
 assert.match(actual.lines[0],/gate flipped OFF → ON \(2026-11-18\)/);
 assert.equal(actual.lines[1],'Alpha new signal: INFY');
 assert.match(actual.lines[2],/hub says its own alerts are off/);
 assert.equal(gateAlerts(actual.snap,data,now).snap,null);
 assert.equal(gateAlerts(prev,{...data,data_through:'2026-11-17'},now).snap,null);
});
const W=[{sym:'INFY',since:at('2026-11-19T00:00:00Z')}], NOW=now;
const bars={bars:{INFY:{t:[at('2026-11-18T03:45:00Z')/1000],c:[100]}}};
const tick=(px,pt=NOW/1000)=>({quotes:{INFY:{px,prev:300,pt}}});
const move=(extra={})=>watchAlerts({watch:W,tick:tick(96),bars,nowMs:NOW,market:true,...extra});
test('watch: price movement needs dated prior close and fresh print, dedupes within session',()=>{
 const a=move();
 assert.match(a.lines[0],/INFY<\/b> -4\.00% vs dated prior close \(96, delayed\)/);
 assert.equal(move({alerted:a.alerted}).lines.length,0);
 assert.equal(move({tick:tick(102)}).lines.length,0);
 assert.equal(move({tick:tick(96, NOW/1000-26*60)}).lines.length,0);
 assert.equal(move({market:false}).lines.length,0);
 assert.equal(move({bars:null}).lines.length,0);
 assert.equal(isMarketHours(at('2026-12-25T04:00:00Z')),false);
});
test('watch: RSI must cross across completed consecutive dates, not a repeated or invalid sheet',()=>{
 const rsi=(v,as_of='2026-11-18')=>({as_of,rows:{INFY:[v]}});
 const watch=(v,old,day)=>watchAlerts({watch:W,rsi:rsi(v,day),wrsi:{INFY:old},nowMs:NOW,market:true});
 const first=watch(75);
 assert.equal(first.lines.length,0);
 assert.deepEqual(first.wrsi.INFY,{day:'2026-11-18',value:75});
 assert.match(watch(71,{day:'2026-11-17',value:66}).lines[0],/crossed above 70 \(71, 2026-11-18\)/);
 assert.match(watch(29,{day:'2026-11-17',value:35}).lines[0],/crossed below 30/);
 assert.equal(watch(71,{day:'2026-11-16',value:66}).lines.length,0);
 assert.equal(watch(-1,{day:'2026-11-17',value:66}).lines.length,0);
 assert.equal(watch(71,{day:'2026-11-17',value:66},'2026-11-17').lines.length,0);
});
test('watch: news only for watched stocks, only after you started watching, once each', () => {
  const ev = (id, sym, iso) => ({ eventClusterId: id, headline: 'H ' + id + ' <x>', publishedAt: iso, sourceTitle: 'S', entities: [{ sym }] });
  const events = [ev('1', 'INFY', '2026-11-19T03:00:00Z'), ev('2', 'INFY', '2026-11-18T03:00:00Z'), ev('3', 'TCS', '2026-11-19T03:00:00Z')];
  const a = watchAlerts({ watch: W, events, nowMs: NOW, market: false });
  assert.equal(a.lines.length, 1);
  assert.match(a.lines[0], /Watch news on <b>INFY<\/b>: H 1 &lt;x&gt;/);
  assert.deepEqual(a.newsIds, ['1']);
  assert.equal(watchAlerts({ watch: W, events, alerted: a.alerted, nowMs: NOW, market: false }).lines.length, 0);
});

test('alert message: one ping, capped at 8 lines with a count of the rest', () => {
  const m = alertMessage(Array.from({ length: 11 }, (_, i) => 'L' + i), at('2026-11-19T05:00:00Z'));
  assert.match(m, /Alerts \(11\) · Thu 19 Nov 13:00 MYT/);
  assert.match(m, /\+3 more/);
  assert.equal((m.match(/^• /gm) || []).length, 8);
});
test('the alert window includes the closing auction from 7 Dec 2026, and not before', () => {
  assert.equal(isMarketHours(at('2026-12-07T10:05:00Z')), true, '15:35 IST on the first auction day: the closing auction is running');
  assert.equal(isMarketHours(at('2026-12-07T10:10:00Z')), false, '15:40 IST: the auction is over');
  assert.equal(isMarketHours(at('2026-12-04T10:05:00Z')), false, '15:35 IST before 7 Dec: the session ended at 15:30');
});

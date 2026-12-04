import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveCloses, archiveUrl, chartCloses, chartUrl, loadIndexDaily, marketRows, marketState, moneyFlows, reportSessions, paperRulebook} from '../scorecard.js';
import {compose, digestFeeds, SLOTS} from '../briefs.js';

const at = Date.parse('2026-12-02T10:30:00Z');
const archived = 'Index Name,Index Date,Closing Index Value\nNifty 50,01-12-2026,25893.25\n"Nifty Bank",01-12-2026,64168.05\nIndia VIX,01-12-2026,15.77';
const stamp=Date.parse('2026-12-02T10:00:00Z')/1000;
const pulse={quotes:{NIFTY:{px:25670,prev:26150.6,pt:stamp},BANKNIFTY:{px:63785.55,prev:64787.1,pt:stamp},VIX:{px:16.10,prev:16.16,pt:stamp}}};
test('2 Dec reported quotes use three exact prior-session closes, not the stale provider previous field',()=>{
  const ref=archiveCloses(archived,'2026-12-01');
  assert.deepEqual(ref,{NIFTY:25893.25,BANKNIFTY:64168.05,VIX:15.77});
  assert.deepEqual(marketRows(marketState(pulse,{'2026-12-01':ref},at),'close').map(q=>[q.pct.toFixed(2),q.official]),[['-0.86',false],['-0.60',false],['2.09',false]]);
  assert.ok(marketRows(marketState(pulse,{'2026-11-30':ref},at),'close').every(q=>q.pct===null));
  assert.ok(marketRows(marketState({quotes:{NIFTY:{...pulse.quotes.NIFTY,pt:stamp-86400}}},{'2026-12-01':ref},at),'close').every(q=>q.px===null));
  const published=marketRows(marketState(pulse,{'2026-12-01':ref,'2026-12-02':{NIFTY:25680}},at),'close');
  assert.equal(published[0].px,25680);assert.equal(published[0].official,true);assert.equal(published[1].official,false);
  assert.equal(archiveUrl('2026-12-01'),'https://nsearchives.nseindia.com/content/indices/ind_close_all_01122026.csv');
  assert.deepEqual(archiveCloses(archived,'2026-11-30'),{});
  assert.deepEqual(archiveCloses(archived+'\nNifty 50,01-12-2026,26000','2026-12-01'),{BANKNIFTY:64168.05,VIX:15.77});
});

test('when the archive is unreadable the Yahoo daily bar for the exact prior session supplies the prior close',()=>{
  // Real shape and values: bars for 1 Dec and 2 Dec 2026, plus the unfinished 3 Dec bar (null close).
  const chart=(closes)=>({chart:{result:[{timestamp:closes.map(([d])=>Date.parse(d+'T03:45:00Z')/1000),indicators:{quote:[{close:closes.map(([,c])=>c)}]}}]}});
  const nsei=chart([['2026-12-01',25893.25],['2026-12-02',25670],['2026-12-03',null]]);
  assert.deepEqual(chartCloses(nsei),{'2026-12-01':25893.25,'2026-12-02':25670});
  assert.deepEqual(chartCloses(null),{});
  assert.deepEqual(chartCloses({chart:{result:[]}}),{});
  assert.equal(chartUrl('VIX'),'https://query1.finance.yahoo.com/v8/finance/chart/%5EINDIAVIX?range=1mo&interval=1d');
  return (async()=>{
    const daily=await loadIndexDaily(async u=>u.includes('%5ENSEI')?nsei:chart([['2026-12-02',63785.55]]));
    assert.equal(daily['2026-12-02'].NIFTY,25670);
    assert.equal(daily['2026-12-02'].BANKNIFTY,63785.55);
    // No archives at all: px still comes from the pulse print, pct from the daily bar of 2 Dec.
    const rows=marketRows(marketState({quotes:{NIFTY:{px:25648.5,pt:Date.parse('2026-12-03T10:00:00Z')/1000}}},{},Date.parse('2026-12-04T00:00:00Z'),daily),'close');
    assert.equal(rows[0].date,'2026-12-03');
    assert.equal(rows[0].previous,25670);
    assert.equal(rows[0].pct.toFixed(2),'-0.08');
    // A daily bar for any other date is never substituted for the prior session.
    const wrong=marketRows(marketState({quotes:{NIFTY:{px:25648.5,pt:Date.parse('2026-12-03T10:00:00Z')/1000}}},{},Date.parse('2026-12-04T00:00:00Z'),{'2026-12-01':{NIFTY:25893.25}}),'close');
    assert.equal(wrong[0].previous,null);
    assert.equal(wrong[0].pct,null);
    // One dead symbol does not sink the loader.
    const partial=await loadIndexDaily(async u=>{ if (u.includes('%5ENSEI')) return nsei; throw new Error('down'); });
    assert.equal(partial['2026-12-02'].NIFTY,25670);
  })();
});

test('early close lookup, NSE weekend and exchange holiday use only date-appropriate references',()=>{
  assert.equal(reportSessions(Date.parse('2026-12-02T04:00:00Z')).last,'2026-12-01');
  assert.equal(reportSessions(Date.parse('2026-12-05T10:30:00Z')).last,'2026-12-04');
  assert.equal(reportSessions(Date.parse('2026-12-25T10:30:00Z')).last,'2026-12-24');
  assert.ok(!reportSessions(Date.parse('2026-12-02T04:00:00Z')).want.includes('2026-12-02'));
});

test('provisional flows require same-date valid pairs; stale data gives only a date',()=>{
  const archive={schema:'tripwire-fiidii/1',source:'NSE provisional',rows:[{date:'2026-11-27',fii:{net:1634.33},dii:{net:-556.42}}]};
  const official=[
    {date:'01-Dec-2026',category:'FII/FPI',buyValue:'18,270.23',sellValue:'17,666.17',netValue:'604.06'},
    {date:'01-Dec-2026',category:'DII',buyValue:'16,116.61',sellValue:'16,235.97',netValue:'-119.36'},
  ];
  assert.deepEqual(moneyFlows(archive,'2026-12-01',official),{date:'2026-12-01',fii:604.06,dii:-119.36});
  assert.deepEqual(moneyFlows(archive,'2026-12-02',official),{date:'2026-12-01',stale:true});
  assert.deepEqual(moneyFlows(archive,'2026-12-01',[official[0],{...official[1],netValue:'11'}]),{date:'2026-11-27',stale:true});
});

test('Rulebook cash balance and P&L are distinct and reject non-reconciling inputs',()=>{
  const w={ schema:'rulebook-ledger/1',as_of:'2026-12-01',config:{capital:1e7},
    picks:[...Array.from({length:23},()=>({status:'open'})),...Array.from({length:3},()=>({status:'closed'}))],
    aggregates:[{n_open:23,n_closed:3},{screen_id:'all',n_open:23,n_closed:3}],
    book_days:[{screen_id:'all',date:'2026-12-01',open_n:23,equity:96830.26,realised:-19590.29,unrealised:116420.55}]};
  assert.deepEqual(paperRulebook(w),{asOf:'2026-12-01',open:23,closed:3,equity:10096830.26,gain:96830.26,unreal:116420.55,realised:-19590.29});
  w.book_days[0].equity=1;
  assert.equal(paperRulebook(w).equity,null);
});

test('stale Alpha gate never masquerades as current and unavailable record is not zero',()=>{
  const state=digestFeeds({signals:{gate:{on:false,date:'2026-11-30'},data_through:'2026-11-30',signals:[],record:{closed:0,wins:0,total_r:0}}},at);
  const text=compose(SLOTS[2],state,null,[],at).text;
  assert.match(text,/Alpha gate OFF on 2026-11-30 \(not current\)/);
  assert.match(text,/Alpha Swing Registry: no current record \(data through 2026-11-30\)/);
  assert.doesNotMatch(text,/0 closed|no signals|0 wins/);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCatchUp, buildNext, emptyLedger, type Bars, type RunIn } from '../src/lib/ledger.ts';
import { isSession } from '../src/lib/calendar.ts';
import { stageLedger, type BarsFile } from '../tools/build-ledger.ts';

const p = '2026-12-01', d2 = '2026-12-02', d3 = '2026-12-03';
const dayEnd = '2026-12-03T11:25:00Z', midday = '2026-12-03T06:05:00Z';
const bar = (c: number) => ({ o:c, h:c, l:c, c });
const names = Array.from({ length:91 }, (_,i) => 'S' + String(i).padStart(2,'0')).concat('OPEN');
const b0: Bars = {OPEN:{[p]:bar(100)}};
const r = (day: string, symbols=['OPEN']): RunIn => ({screen_id:'pio',run_date:day,passed:symbols,taken:symbols,universe_n:92,not_scorable_n:0});
const prev = buildNext(emptyLedger('signal-close'), {as_of:p,built_on:p,runs:[r(p)],bars:b0,benchmark_close:1000});
const committed = (sym: string) => sym === 'OPEN' ? {date:p,c:100} : null;
const all = (L: typeof prev, d: string) => L.book_days.find(x => x.screen_id === 'all' && x.date === d)!;
const fixture = (count2=92,count3=92,start=dayEnd): BarsFile => ({
  benchmark:{[p]:1000,[d2]:1001,[d3]:1002}, benchmark_symbol:'^CRSLDX',
  bars:Object.fromEntries(names.map((s,i) => [s,{[p]:bar(100),
    ...(i<count2 ? {[d2]:bar(102)} : {}), ...(i<count3 || s==='OPEN' ? {[d3]:bar(105)} : {})}])),
  missing:[], fetched_at: start, fetch_started_at:start,
});
const stage = (raw: BarsFile, runs: RunIn[]=[]) => stageLedger(prev,raw,runs,Date.parse(dayEnd)+3600000,committed);

test('previous code can append a thin earlier day and uses its stale open close; new code withholds both days',() => {
  const raw=fixture(58,79);
  const old=buildCatchUp(prev,{as_of:d3,built_on:dayEnd,runs:[],bars:raw.bars,benchmark:raw.benchmark},isSession);
  assert.deepEqual(old.map(s=>s.date),[d2,d3]);
  assert.equal(all(old[0].ledger,d2).unrealised,all(prev,p).unrealised);
  assert.ok(all(old[1].ledger,d3).unrealised>all(old[0].ledger,d2).unrealised);
  assert.throws(()=>stage(raw),/58\/92 .*2026-12-02/);
  assert.equal(prev.as_of,p);
});

test('forming later benchmark is ignored for the whole fetch and does not prevent prior covered date',() => {
  const raw=fixture(92,92,midday);
  raw.fetched_at=dayEnd; // downloaded after the clock changed, but acquisition began while Dec 3 was forming
  raw.cash_market_fallbacks=[{session:d2,source:'NSE CM-UDiFF Final',symbols:['OPEN']}];
  const s=stage(raw)!;
  assert.deepEqual(s.steps.map(x=>x.date),[d2]);
  assert.equal(s.next.as_of,d2);
  assert.equal(s.bars.OPEN[d3],undefined);
  assert.equal(s.next.book_days.at(-1)?.benchmark_close,1001);
});

test('a completed NSE benchmark-calendar gap rejects the whole batch',() => {
  const raw=fixture();
  delete raw.benchmark[d2];
  assert.throws(()=>stage(raw),/no exact Nifty 500 benchmark close for 2026-12-02/);
  raw.benchmark[d2]=0;
  assert.throws(()=>stage(raw),/no exact Nifty 500 benchmark close for 2026-12-02/);
});

test('invalid or absent exact active OHLC cannot borrow an older valuation even when 85% passes',() => {
  const raw=fixture();
  raw.bars.OPEN[d2]={o:102,h:100,l:100,c:102};
  assert.throws(()=>stage(raw),/active paper entries lack exact OHLC for 2026-12-02: OPEN/);
  raw.bars.OPEN[d2]=bar(102);
  raw.bars.OPEN[p]=bar(101);
  assert.throws(()=>stage(raw),/active price basis does not match the committed 2026-12-01 close: OPEN/);
});

test('after both dates clear, each uses its exact price; no same-date rewrite',() => {
  const s=stage(fixture())!;
  assert.deepEqual(s.steps.map(x=>x.date),[d2,d3]);
  for(const d of [d2,d3])assert.ok(all(s.next,d).unrealised>all(prev,p).unrealised);
  assert.deepEqual(s.next.book_days[0],prev.book_days[0]);
  const again=stageLedger(s.next,fixture(),[],Date.parse(dayEnd)+3600000,committed);
  assert.equal(again,null);
});

test('new weekly entry is required on its own stage and remains required in the following session',() => {
  const raw=fixture();
  delete raw.bars.S00[d3];
  assert.throws(()=>stage(raw,[r(d2,['OPEN','S00'])]),/active paper entries lack exact OHLC for 2026-12-03: S00/);
  raw.bars.S00[d3]=bar(105);
  const s=stage(raw,[r(d2,['OPEN','S00'])])!;
  assert.ok(s.steps[0].ledger.picks.some(x=>x.symbol==='S00' && x.fills[0].date===d2));
});

test('the first session of 2027 follows the last of 2026, and a holiday inside 2027 is not a missing close',() => {
  const y=['2026-12-31','2027-01-01'], h=['2027-01-25','2027-01-27'];
  for (const [from,to] of [y,h]) {
    const start=buildNext(emptyLedger('signal-close'),{as_of:from,built_on:from,runs:[r(from)],bars:{OPEN:{[from]:bar(100)}},benchmark_close:1000}), end=`${to}T11:25:00Z`;
    const raw: BarsFile={benchmark:{[from]:1000,[to]:1001},benchmark_symbol:'^CRSLDX',bars:Object.fromEntries(names.map(s=>[s,{[from]:bar(100),[to]:bar(102)}])),missing:[],fetched_at:end,fetch_started_at:end};
    const s=stageLedger(start,raw,[],Date.parse(end)+3600000,(sym)=>sym==='OPEN'?{date:from,c:100}:null)!;
    assert.deepEqual(s.steps.map(x=>x.date),[to]); assert.equal(s.next.as_of,to);
  }
});

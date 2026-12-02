import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Screen, ScreenRow } from '@askakshay/data';
import { dailyEdition } from '../src/lib/daily-edition.ts';

const day='2026-12-02';
const row=(sym:string, metrics:Partial<ScreenRow>={}):ScreenRow=>({sym,liquid:true,last_date:day,price:94,sma50:90,sma200:100,r1w:2,r1m:5,r3m:-2,...metrics});
const screen=(rows:ScreenRow[],as_of:string|null=day):Screen=>({built_on:'2026-12-03',breadth:{as_of},rows});

test('keeps the price-session date apart from build date, and counts aligned trends with all four checks',()=>{
  const rows=[row('ALIGN',{price:112,sma50:102,r3m:5}),row('FLAT3M',{price:112,sma50:102,r3m:0}),
    row('SAME50',{price:90}),row('WATCH',{price:100,has_stmts:false}),row('FLATWEEK',{r1w:0}),
    row('MOVERS',{price:122,sma50:90,r1w:20,r1m:60}),row('NEXT',{last_date:'2026-12-03'})];
  const out=dailyEdition(screen(rows),'2026-12-03');
  assert.equal(out.asOf,day);
  assert.equal(out.waitingFor,'2026-12-03');
  assert.equal(out.coverage.eligible,6);
  assert.equal(out.aligned,1);
  assert.equal(out.emergingCount,1);
  assert.deepEqual(out.watch.map(x=>x.sym),['WATCH']);
});
test('rejects stale and ambiguous symbols, dry liquidity and missing or impossible numbers; exclusions are disjoint',()=>{
  const rows=[row('dup'),row('DUP',{stale:true}),row('BAD.EX'),row('STALE',{stale:true}),row('NONE',{last_date:null}),
    row('DRY',{liquid:false}),row('BROKEN',{sma50:0}),row('MISSING',{r1m:null}),row('NAN',{r3m:NaN}),row('IMPOSSIBLE',{r1w:-100}),row('LIVE')];
  const out=dailyEdition(screen(rows),day);
  assert.deepEqual(out.coverage,{screened:11,ambiguous:3,date:2,liquidity:1,metrics:4,eligible:1});
  assert.deepEqual(out.watch.map(x=>x.sym),['LIVE']);
});
test('sort by one month, one week and ticker, capped at three even when publisher order changes',()=>{
  const rows=[row('ZZZ',{r1m:6}),row('QWE',{r1w:3,r1m:7}),row('DEF',{r1w:4,r1m:7}),
    row('ABC',{r1w:4,r1m:7}),row('HIGH',{r1m:9})];
  for(const input of [rows,[...rows].reverse()]){
    const out=dailyEdition(screen(input),day);
    assert.equal(out.emergingCount,5);
    assert.deepEqual(out.watch.map(x=>x.sym),['HIGH','ABC','DEF']);
  }
});
test('missing, nonsensical or ahead-of-session date does not become a new edition or a zero-based claim',()=>{
  for(const date of [null,'2026-02-31','2026-12-03']){
    const out=dailyEdition(screen([row('NO')],date),day);
    assert.equal(out.asOf,null);
    assert.equal(out.waitingFor,null);
    assert.equal(out.coverage.eligible,0);
    assert.deepEqual(out.watch,[]);
  }
});

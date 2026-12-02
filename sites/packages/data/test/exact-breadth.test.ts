import { test } from 'node:test';
import assert from 'node:assert/strict';
import { field, movers, priceDay, summarise, universe } from '../src/derive.ts';
import type { Screen } from '../src/types.ts';

const screen: Screen = {
  built_on:'2026-12-02',breadth:{as_of:'2026-12-01'},rows:[
    {sym:'LARGE', sector:'Tech', last_date:'2026-12-01', price:100, sma200:90, r1d:2, mcap_cr:42000},
    {sym:'SMALL', sector:'Tech', last_date:'2026-12-01', price:32000, sma200:31000, r1d:-2,mcap_cr:1000},
    {sym:'OLD', sector:'Tech', last_date:'2026-11-30', price:3000,sma200:100,r1d:80,mcap_cr:50000},
    {sym:'UNDATED',sector:'Bank',price:100,sma200:90,r1d:-90,mcap_cr:50000},
    {sym:'STALE',sector:'Tech',last_date:'2026-12-01',stale:true,price:800,sma200:100,r1d:75,mcap_cr:50000},
    {sym:'MISSING',sector:'Tech',last_date:'2026-12-01',price:100,sma200:90,r1d:null,mcap_cr:50000},
  ],
};
test('daily breadth, sectors, dots and movers exclude older, unpublished or stale prices',()=>{
  const s=summarise(screen);
  assert.deepEqual(s.day,{up:1,down:1,flat:0,counted:2,excludedDate:3,excludedChange:1});
  assert.deepEqual(s.sectors,[{name:'Tech',n:2,median:0}]);
  assert.deepEqual(s.above200,{above:3,withHistory:3});
  assert.deepEqual(movers(screen).up.map(x=>x.sym),['LARGE']);
  assert.equal(movers(screen).down.length,0);
  assert.deepEqual(field(screen).rows.map(r=>[r[0],r[3]]),[['LARGE',2],['SMALL',-2],['OLD',null],['UNDATED',null],['STALE',null],['MISSING',null]]);
});
test('a missing screen date is not a catch-all and differently sourced date is preserved',()=>{
  const noDate={...screen,breadth:{}};
  assert.equal(summarise(noDate).day.counted,0);
  assert.equal(movers(noDate).up.length,0);
  assert.equal(priceDay('2026-11-30'),'2026-11-30');
  assert.equal(priceDay('2026-11-31'),null);
  assert.equal(priceDay(null),null);
});
test('quote universe exposes market cap independently of per-share MA200 and keeps old offsets',()=>{
  const rows=universe(screen).rows;
  const large=rows.find(x=>x[0]==='LARGE')!;
  const small=rows.find(x=>x[0]==='SMALL')!;
  assert.deepEqual(large.slice(0,5),['LARGE','Tech','LARGE',90,null]);
  assert.equal(large[5],42000);
  assert.equal(small[3],31000);
  assert.equal(small[5],1000);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heatRows,heatMoves,filterHeat,DEFAULT_FILTERS,heatTone,monthMoves,scopeHeatRows,usableMapQuote,type HeatRow } from '../src/lib/heat-map.ts';
import type { LiveState } from '../src/islands/live.ts';

const close='2026-12-01', now=Date.parse('2026-12-02T07:00:00Z'), sec=now/1000;
const rows=heatRows([
  {sym:'TCS',name:'Tata Consultancy',sector:'Technology',tier:'large',mcap_cr:900000,last_date:close,r1d:1},
  {sym:'BSE',name:'BSE Ltd',sector:'Financial Services',tier:'large',mcap_cr:160000,last_date:close,r1d:-2},
  {sym:'DAY',name:'New Day',sector:'Technology',tier:'small',mcap_cr:450,last_date:'2026-11-30',r1d:99},
  {sym:'MISS',name:'Missing',sector:'Technology',tier:'small',mcap_cr:0,last_date:close,r1d:42},
  {sym:'CLOSE',name:'Static close only',sector:'Technology',mcap_cr:550,last_date:close,r1d:0},
],close);
const q=(pct:number,t:number)=>({t,px:100+pct,prev:100,pct});
const live:LiveState={
  session:'2026-12-02',phase:'continuous',fresh:true,open:true,at:sec-12,
  quotes:new Map([['TCS',q(-3,sec-60)],['BSE',q(5,sec-86400)],['DAY',q(4,sec-12)],
    ['MISS',q(6,sec-20)],['CLOSE',q(-8,sec-1801)]]),
};
test('auto current-session rows cannot pool previous dates, over-age quotes or fallback close prices',()=>{
  const h=heatMoves(rows,close,live,now,'auto');
  assert.equal(h.eligible,4);
  assert.equal(h.liveCount,2);
  assert.equal(h.closeCount,3);
  assert.equal(h.at,sec-12);
  assert.equal(h.view,'live');
  assert.deepEqual(h.rows.map(r=>[r.row[0],r.move]),[['TCS',-3],['DAY',4]]);
});
test('exact scheduled close safely restores a dated map after failure or while closed',()=>{
  for (const state of [null,{...live,phase:'closed'} as LiveState,{...live,quotes:new Map()}]) {
    const h=heatMoves(rows,close,state,now,'auto');
    assert.equal(h.view,'close');
    assert.deepEqual(h.rows.map(r=>[r.row[0],r.move]),[['TCS',1],['BSE',-2],['CLOSE',0]]);
    assert.equal(heatMoves(rows,close,state,now,'live').rows.length,0);
  }
  const h=heatMoves(rows,close,live,now,'close');
  assert.equal(h.view,'close');
  assert.equal(h.rows[0].t,null);
});
test('combined filters and order operate on the visible basis only, with accessible neutral/positive buckets',()=>{
  const h=heatMoves(rows,close,live,now,'auto');
  const test=(x:Partial<typeof DEFAULT_FILTERS>)=>filterHeat(h.rows,{...DEFAULT_FILTERS,...x}).map(r=>r.row[0]);
  assert.deepEqual(test({q:'tata',sector:'Technology',size:'large',direction:'down',floor:'3'}),['TCS']);
  assert.deepEqual(test({q:'DAY',direction:'down'}),[]);
  assert.deepEqual(test({order:'swing'}),['DAY','TCS']);
  assert.deepEqual(test({direction:'down',floor:'5'}),[]);
  assert.equal(heatTone(0),'z');
});
test('same-session future trades and uncomputed percentage changes never get drawn as zeros',()=>{
  const bad={...live,quotes:new Map([['TCS',q(10,sec+1)],['DAY',{...q(1,sec-1),pct:null}]])};
  assert.equal(heatMoves(rows,close,bad,now,'live').rows.length,0);
});

test('the seven color bands partition signed moves exactly at zero, one and three', () => {
  const values=[-3.01,-3,-2,-1,-0.01,0,0.01,1,2.99,3,3.01];
  assert.deepEqual(values.map(heatTone),['d3','d3','d2','d2','d1','z','u1','u2','u2','u3','u3']);
  const rows=values.map((move,i)=>({row:[String(i),'Example','Tech','large',100,null] as HeatRow,move,t:null}));
  const f={...DEFAULT_FILTERS,bands:['d3','u2'] as ('d3'|'u2')[]};
  assert.deepEqual(filterHeat(rows,f).map(x=>x.move).sort((a,b)=>a-b),[-3.01,-3,1,2.99]);
  assert.deepEqual(filterHeat(rows,{...f,direction:'up'}).map(x=>x.move).sort((a,b)=>a-b),[1,2.99]);
  assert.equal(filterHeat(rows,{...DEFAULT_FILTERS,bands:[]}).length,values.length);
});

test('the five completed-session return is dated, adjusted-provider data and never substitutes a daily or delayed move',()=>{
  const dated=heatRows([
    {sym:'BSE',sector:'Finance',mcap_cr:800,last_date:close,r1d:-2,r1w:5.2,price:1200.15},
    {sym:'TCS',sector:'Tech',mcap_cr:900,last_date:close,r1d:0,price:100},
    {sym:'OLD',sector:'Tech',mcap_cr:600,last_date:'2026-11-30',r1w:12,price:200},
    {sym:'STALE',sector:'Tech',mcap_cr:300,last_date:close,stale:true,r1w:4,price:300},
  ],close);
  const h=heatMoves(dated,close,live,now,'week');
  assert.deepEqual(h.rows.map(x=>[x.row[0],x.move,x.t,x.row[7]]),[['BSE',5.2,null,1200.15]]);
  assert.equal(h.view,'week');
  assert.equal(h.closeCount,2);
  assert.equal(h.liveCount,0);
  assert.equal(dated[2][7],null);
  assert.equal(dated[3][7],null);
  assert.equal(heatMoves(heatRows([{sym:'BSE',sector:'Finance',mcap_cr:800,last_date:close,r1w:10}],null),null,live,now,'week').weekCount,0);
});
test('market groups have independent full-screen scope, not rankings among just quoted names or index members',()=>{
  const universe=heatRows(Array.from({length:55},(_,i)=>({
    sym:'CO'+i,sector:'Finance',mcap_cr:100+i,tier:i%2?'mid':'large',last_date:close,r1d:i<=4?20:0,
  })),close);
  const top=scopeHeatRows(universe,'top50');
  assert.equal(top.length,50);
  assert.equal(top[0][0],'CO54');
  assert.equal(top.some(x=>x[0]==='CO4'),false);
  assert.equal(scopeHeatRows(universe,'mid').length,27);
  assert.equal(scopeHeatRows(universe,'all'),universe);
  assert.deepEqual(filterHeat(heatMoves(top,close,null,now,'close').rows,{...DEFAULT_FILTERS,direction:'up'}),[]);
});
test('a source time and positive delayed price can be eligible without a reference, but a move cannot',()=>{
  const b=rows.find(r=>r[0]==='BSE')!;
  const noPrior={...live,quotes:new Map([['BSE',{...q(2,sec-1),pct:null,prev:null}]])};
  assert.equal(usableMapQuote(b,close,noPrior,now)?.px,102);
  assert.equal(heatMoves(rows,close,noPrior,now,'live').rows.length,0);
  assert.equal(usableMapQuote(b,close,{...noPrior,phase:'closed'},now),null);
});

test('the one-month move rides the same dated gate as the day and week moves', () => {
  const rows2 = heatRows([
    { sym: 'TCS', name: 'Tata Consultancy', sector: 'Technology', tier: 'large', mcap_cr: 900000, last_date: close, r1d: 1, r1w: 2, r1m: -7.5 },
    { sym: 'OLD', name: 'Older Dated', sector: 'Technology', tier: 'small', mcap_cr: 500, last_date: '2026-11-30', r1d: 3, r1w: 4, r1m: 42 },
  ], close);
  assert.equal(rows2[0][17], -7.5);
  assert.equal(rows2[1][17], null); // an older-dated row borrows no month figure
  assert.deepEqual(monthMoves(rows2).map(m => [m.row[0], m.move]), [['TCS', -7.5]]);
});

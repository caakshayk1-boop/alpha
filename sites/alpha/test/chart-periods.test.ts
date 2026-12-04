import test from 'node:test';
import assert from 'node:assert/strict';
import { averageAt,chartBars,rsiAt,withScreenClose,type ChartFeed } from '../src/lib/chart-periods.ts';
const t=(s:string)=>Date.parse(s+'T09:15:00+05:30')/1000;
const now=Date.parse('2026-12-02T13:35:00+05:30');
const d:ChartFeed={t:['2026-10-27','2026-11-23','2026-11-25','2026-11-26','2026-11-27','2026-12-01','2026-12-02'].map(t),
 c:[99,105,108,109,107,112,200],o:[96,102,106,109,109,109,165],h:[100,106,111,111,110,113,210],l:[94,101,104,105,106,107,164],
 interval:'1d',fetched_at:'2026-12-02T13:14:00+05:30'};
test('daily, weekly and monthly use only finished sessions and real OHLC; excludes initial partial bucket',()=>{
 const daily=chartBars(d,'2026-12-01','daily',now);
 assert.equal(daily.length,6);assert.equal(daily.at(-1)?.t,t('2026-12-01'));
 for(const p of ['weekly','monthly'] as const){
  const bars=chartBars(d,'2026-12-01',p,now);
  assert.equal(bars.length,2);
  assert.deepEqual(bars[0].candle,{open:102,high:111,low:101});
  assert.equal(bars[0].close,107);assert.equal(bars.at(-1)?.close,112);
  assert.deepEqual(averageAt(bars,2),[null,109.5]);
 }
});
test('does not synthesize a candle if any required source component is invalid',()=>{
 const missing={...d,h:[100,106,0,111,110,113,210]};
 const bars=chartBars(missing,'2026-12-01','weekly',now);
 assert.equal(bars[0].candle,null);
 assert.equal(bars[0].close,107);
 assert.deepEqual(chartBars({...d,interval:'1wk'},'2026-12-01','daily',now),[]);
});

test('RSI uses only past selected-period bars and handles neutral flat history',()=>{
 const make=(xs:number[])=>xs.map((close,i)=>({key:String(i),t:i,close,candle:null}));
 assert.deepEqual(rsiAt(make([10,10,10,11,10]),2),[null,null,50,100,100-100/1.5]);
 assert.deepEqual(rsiAt(make([4,3,2]),2),[null,null,0]);
 assert.deepEqual(rsiAt(make([5,6,7,8]),14),[null,null,null,null]);
});

test('the screen close completes the orbit only when it is newer than the feed',()=>{
 // the feed ends 2 Dec (its newest Yahoo bar is unfilled upstream); the screen's close is dated 3 Dec
 const feed:ChartFeed={t:[t('2026-12-01'),t('2026-12-02')],c:[100,101],interval:'1d',fetched_at:'2026-12-04T07:30:00+05:30'};
 const done=withScreenClose(feed,99.5,'2026-12-03');
 assert.equal(done?.c.length,3);assert.equal(done?.c.at(-1),99.5);
 assert.equal(done?.t.at(-1),t('2026-12-03'));
 // the appended bar is close-only: it draws as a line point, never a candle
 const bars=chartBars(done,'2026-12-03','daily',Date.parse('2026-12-04T07:35:00+05:30'));
 assert.equal(bars.at(-1)?.close,99.5);assert.equal(bars.at(-1)?.candle,null);
 // a feed that already carries the day, or a newer one, is returned untouched
 assert.equal(withScreenClose(feed,101,'2026-12-02'),feed);
 assert.equal(withScreenClose(feed,101,'2026-12-01'),feed);
 assert.equal(withScreenClose(done,1,'2026-12-03'),done);
 // no usable screen close, no completion
 assert.equal(withScreenClose(feed,null,'2026-12-03'),feed);
 assert.equal(withScreenClose(feed,0,'2026-12-03'),feed);
 assert.equal(withScreenClose(feed,99.5,null),feed);
 assert.equal(withScreenClose(null,99.5,'2026-12-03'),null);
});

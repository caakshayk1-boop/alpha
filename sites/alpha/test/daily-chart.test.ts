import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completedDailySeries } from '../src/lib/daily-chart.ts';
const local = (d: string, t = '09:15:00') => d + 'T' + t + '+05:30';
const sec = (d: string, t?: string) => Date.parse(local(d,t))/1000;
const ms = (d: string, t: string) => Date.parse(local(d,t));
const caseData = (days: string[], fetched_at?: string) => ({ t: days.map(d=>sec(d)), c: days.map((_,i)=>100+i), fetched_at });

test('in-session and cached forming candle do not become the completed close when the clock advances', () => {
  const d='2026-12-02', data=caseData(['2026-12-01', d],local(d,'12:50:00'));
  assert.deepEqual(completedDailySeries(data,'2026-12-01',ms(d,'12:51:00')).c,[100]);
  assert.deepEqual(completedDailySeries(data,d,ms(d,'16:01:00')).c,[100]);
  assert.deepEqual(completedDailySeries({...data,fetched_at:local(d,'16:01:00')},'2026-12-01',ms(d,'16:01:30')).c,[100,101]);
});
test('Dec 7 closing auction and the post-auction allowance do not admit the current date', () => {
  const d='2026-12-07', days=['2026-12-04',d];
  for(const t of ['15:30:00','15:44:59','15:45:00','15:59:59'])
    assert.deepEqual(completedDailySeries(caseData(days,local(d,t)),'2026-12-04',ms(d,t)).c,[100]);
  assert.deepEqual(completedDailySeries(caseData(days,local(d,'16:00:00')),'2026-12-04',ms(d,'16:00:00')).c,[100,101]);
});
test('known NSE closure, malformed response and legacy timestamps are conservative', () => {
  const d='2026-12-25', now=ms(d,'16:30:00');
  assert.deepEqual(completedDailySeries(caseData(['2026-12-24',d],local(d,'16:29:00')),d,now).c,[100]);
  const d2='2026-12-28', now2=ms(d2,'16:30:00');
  assert.deepEqual(completedDailySeries(caseData(['2026-12-24',d2]),d2,now2).c,[100]);
  assert.deepEqual(completedDailySeries(caseData(['2026-12-24',d2],local(d2,'16:30:01')),d2,now2).c,[100]);
  assert.deepEqual(completedDailySeries({t:[sec(d2)],c:[]},d2,now2).c,[]);
});
test('sorting, invalid prices, duplicates and future bars cannot distort RSI inputs', () => {
  const d='2026-12-02', now=ms(d,'20:00:00');
  const data={t:[sec('2026-12-01','12:00:00'),sec(d),sec('2026-12-01'),sec('2026-12-03'),sec('2026-11-30')],
    c:[102,103,100,999,0],fetched_at:local(d,'16:10:00')};
  assert.deepEqual(completedDailySeries(data,d,now),{t:[sec('2026-12-01','12:00:00'),sec(d)],c:[102,103]});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { closeFeedView } from '../src/lib/closefeed.ts';
import type { Feed, Row } from '../src/lib/feed.ts';
const date = '2026-12-01';
function seed(rows: Row[]): Feed {
  return { asOf: date, builtOn: date, rows, bySym: new Map(rows.map((x)=>[x.sym,x])), detail: {}, swot: {}, season: null,
    meta: { breadth: { advancing: 10, declining: 10 } } };
}
test('member brief excludes off-date, undated and invalid prices without changing the selection feed', () => {
  const base = seed([{sym:'A',last_date:date,price:100,r1d:3,sma200:80},{sym:'B',last_date:date,price:100,r1d:0,sma200:110},
    {sym:'C',last_date:'2026-11-30',price:100,r1d:-3},{sym:'D',price:100,r1d:2},{sym:'E',last_date:date,price:-100,r1d:3}]);
  const x = closeFeedView(base);
  assert.equal(x.total,5); assert.equal(x.sameDate,2); assert.equal(x.comparable,2);
  assert.equal(x.feed.meta.breadth.advancing,1); assert.equal(x.feed.meta.breadth.declining,0);
  assert.equal(x.feed.meta.breadth.above200_count,1); assert.equal(x.feed.meta.breadth.above200_eligible,2);
  assert.equal(base.rows.length,5); assert.equal(base.meta.breadth.advancing,10);
});
test('no exact-date returns is absence, not zero advancing and declining', () => {
  const x = closeFeedView(seed([{sym:'A',last_date:date,price:100}]));
  assert.equal(x.feed.meta.breadth.advancing,null); assert.equal(x.feed.meta.breadth.declining,null);
  assert.equal(x.feed.meta.breadth.above200_count,null); assert.equal(x.comparable,0);
});

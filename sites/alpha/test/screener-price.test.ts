import test from 'node:test';
import assert from 'node:assert/strict';
import {moreRecentScreenPrice} from '../src/lib/screener-price.ts';
const quote={px:2522.3,t:1796205488,pct:-42,prev:9999};
test('2 Dec delayed quote uses the exact 1 Dec screen price, not the vendor previous value',()=>{
 const q=moreRecentScreenPrice(quote,2625.1,'2026-12-01','2026-12-02');
 assert.equal(q?.px,2522.3);
 assert.equal(q?.prev,2625.1);
 assert.equal(q?.pct?.toFixed(2),'-3.92');
});
test('dated screen of same day wins and missing prior data cannot produce a day percent',()=>{
 assert.equal(moreRecentScreenPrice(quote,2500,'2026-12-02','2026-12-02'),undefined);
 assert.equal(moreRecentScreenPrice(quote,2500,'2026-11-30','2026-12-02')?.pct,null);
 assert.equal(moreRecentScreenPrice(quote,2500,'2026-11-30','2026-12-03'),undefined);
 assert.equal(moreRecentScreenPrice(quote,2500,null,'2026-12-02'),undefined);
});

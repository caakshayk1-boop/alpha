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

import {screenPriceBasis, screenPriceBasisWord, quoteIsScreenPrice} from '../src/lib/screener-price.ts';
test('one basis vocabulary: edition close is published, an earlier close is the previous close (A5 relabel)',()=>{
 assert.equal(screenPriceBasisWord('2026-12-03','2026-12-03'),'Published screen price');
 assert.equal(screenPriceBasisWord('2026-12-02','2026-12-03'),'Previous close');
 assert.equal(screenPriceBasisWord('2026-12-02','2026-12-03',true),'Flagged stale screen price');
 assert.equal(screenPriceBasis('2026-12-02','2026-12-03'),'Previous close · 2 Dec 2026');
 assert.equal(screenPriceBasis(null,'2026-12-03'),'Screen price · date not published');
});
test('a quote printing the screen price is the same figure; a different price is a new one (A5)',()=>{
 assert.equal(quoteIsScreenPrice({px:222.99},222.99),true);
 assert.equal(quoteIsScreenPrice({px:222.990005},222.99),true);
 assert.equal(quoteIsScreenPrice({px:223.01},222.99),false);
 assert.equal(quoteIsScreenPrice({px:222.99},null),false);
 assert.equal(quoteIsScreenPrice(null,222.99),false);
});

import { currentPrice } from '../src/lib/screener-price.ts';
test('current mode can price older or missing screen rows without importing an old day move',()=>{
 const q={...quote,prev:2500};
 assert.equal(currentPrice(q,2100,'2026-11-30','2026-12-02')?.prev,2500);
 assert.equal(currentPrice(q,null,null,'2026-12-02')?.px,2522.3);
 assert.equal(currentPrice({...q,prev:null},2100,'2026-11-30','2026-12-02')?.pct,null);
 assert.equal(currentPrice(q,2522.3,'2026-12-01','2026-12-02')?.pct,0);
 assert.equal(currentPrice(q,2520,'2026-12-02','2026-12-02',false,true),undefined);
 assert.equal(currentPrice(q,2520,'2026-12-03','2026-12-02'),undefined);
});

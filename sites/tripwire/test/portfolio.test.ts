import {test} from 'node:test';
import assert from 'node:assert/strict';
import {markTotal} from '../src/lib/portfolio.ts';
import {priceLine,closeRow} from '../../packages/ui/src/components/price-list.ts';

test('mark only remaining shares, retain recorded net and withhold incomplete totals',()=>{
 const a={qty:4,mark:90,net:32,price:87.30,t:111},b={qty:3,mark:110,net:-10,price:120,t:112};
 const full=markTotal([a,b]);
 assert.equal(full.net,41.2);
 assert.equal(full.delta,19.2);
 assert.equal(full.oldest,111);
 assert.equal(markTotal([a,{...b,net:null}]).net,null);
 assert.equal(markTotal([a,{...b,qty:null}]).delta,null);
 assert.equal(markTotal([{...a,price:NaN},b]).net,null);
 assert.equal(markTotal([]).net,null);
});
test('current and last close move together while dated selections remain unchanged',()=>{
 const day='2026-12-21',x=closeRow('A',{last_date:day,price:90,r1d:-5},day);
 const state={phase:'continuous',markSession:'2026-12-22',quotes:new Map([['A',{px:99,t:222,prev:90}]])};
 assert.equal(priceLine(x,state).move?.toFixed(1),'10.0');
 assert.equal(priceLine(x,state,true).move,-5);
 assert.equal(priceLine(x,state,true).price,90);
 assert.equal(priceLine(x,{...state,phase:'closed',markSession:day}).price,90);
 assert.equal(closeRow('A',{last_date:day,price:90,r1d:-5},'2026-12-22').move,null);
});

import { datedMove, settledBook } from '../../packages/ui/src/components/price-list.ts';
test('a settled book is complete only when every mark matches the session',()=>{
 const day='2026-12-22',state={phase:'closed',markSession:day};
 const x={sym:'X',day,price:102,move:2};
 assert.equal(datedMove(x,102,day),2);
 assert.equal(datedMove(x,100,day),null);
 assert.equal(datedMove(x,102,'2026-12-21'),null);
 const row={markDay:day,mark:102};
 assert.equal(settledBook([row],state),true);
 assert.equal(settledBook([row,{...row,mark:null}],state),false);
 assert.equal(settledBook([row],{...state,phase:'continuous'}),false);
 assert.equal(settledBook([row],{...state,markSession:'2026-12-23'}),false);
});

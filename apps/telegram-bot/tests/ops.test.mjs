import test from 'node:test';
import assert from 'node:assert/strict';
import {opsSlot,composeOps,getOpsInputs} from '../ops.js';
const at=x=>Date.parse(x);
test('operations trial uses MYT and stops at the end of Saturday',()=>{
 assert.equal(opsSlot(at('2026-12-02T18:59:00Z')),null);
 assert.equal(opsSlot(at('2026-12-02T19:00:00Z')).key,'2026-12-03:ops');
 assert.equal(opsSlot(at('2026-12-04T19:55:00Z')).key,'2026-12-05:ops');
 assert.equal(opsSlot(at('2026-12-04T20:00:00Z')),null);
 assert.equal(opsSlot(at('2026-12-05T19:00:00Z')),null);
});
test('health report labels working, stale, missing and invalid without signals',()=>{
 const date='2026-12-02';
 const f={alpha:{as_of:date,count:991},rb:{schema:'rulebook-ledger/1',as_of:date,picks:[],book_days:[]},
 flow:{schema:'tripwire-fiidii/1',source:'NSE',rows:[{date:'2026-11-27',fii:{net:1},dii:{net:-1}}]}};
 const t=composeOps(f,at('2026-12-02T19:00:00Z'));
 assert.match(t,/Working: Alpha screen/);
 assert.match(t,/Tripwire book: no usable publication/);
 assert.match(t,/Rulebook account: 2026-12-02 failed a data check/);
 assert.match(t,/NSE flows: 2026-11-27 instead of 2026-12-02/);
 assert.doesNotMatch(t,/Nifty|Gate|pick/);
});
test('a failed dependency does not cancel the other health checks',async()=>{
 const seen=[];
 const f=await getOpsInputs(async url=>{seen.push(url);if(url.includes('summary'))throw new Error('offline');return {ok:true};});
 assert.equal(seen.length,4);
 assert.ok(seen.every(x=>!x.includes('news.askakshay')));
 assert.equal(f.alpha,null);
 assert.deepEqual(f.tw,{ok:true});
});

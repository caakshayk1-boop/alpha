import test from 'node:test'
import assert from 'node:assert/strict'
import * as P from '../dist/practice.mjs'
const at=s=>Date.parse(s+'+05:30'),sec=ms=>Math.floor(ms/1000)
const open=at('2027-01-04T11:00:00'),t=sec(open),sunday=at('2027-01-03T12:00:00')
const buy=(s,o,q,now=open)=>P.place(s,{sym:'TCS',qty:10,px:100,stop:95,target:110,...o},q,now)
test('An order in the session fills at the latest trade, with charges taken from cash',()=>{
 const {state,filled}=buy(P.fresh(100000),{},[101,99,t-5])
 assert.ok(filled);assert.equal(state.open[0].px,101)
 assert.equal(state.cash,Math.round((100000-1010-1.2)*100)/100)
})
test('While NSE is shut an order waits, and an older price can never fill it',()=>{
 const {state,filled}=buy(P.fresh(100000),{},[101,99,sec(sunday)-90000],sunday)
 assert.equal(filled,false);assert.equal(state.wait.length,1);assert.equal(state.cash,100000)
 assert.ok(P.reserved(state)>1000)
 assert.equal(P.live(state,{TCS:[101,99,sec(sunday)-90000]},sunday).state.wait.length,1)
 const done=P.live(state,{TCS:[104,99,t-5]},open)
 assert.equal(done.state.open[0].px,104);assert.equal(done.said[0].kind,'Filled')
})
test('A stop already crossed by the opening gap is dropped, and the position says so',()=>{
 const {state}=buy(P.fresh(100000),{},null,sunday),s=P.live(state,{TCS:[94,99,t-5]},open).state
 assert.equal(s.open[0].px,94);assert.equal(s.open[0].stop,null);assert.equal(s.open[0].gapped,true)
})
test('Stops and targets close at the trade that crossed them, and only at a later trade',()=>{
 const s=buy(P.fresh(100000),{},[100,99,t-50]).state
 assert.equal(P.live(s,{TCS:[90,99,t-50]},open).state.open.length,1)
 const gap=P.live(s,{TCS:[90,99,t-5]},open)
 assert.equal(gap.said[0].kind,'Stop');assert.equal(gap.state.done[0].out,90)
 assert.ok(gap.state.done[0].r<-2,'a gap through the stop costs more than 1R')
 const won=P.live(s,{TCS:[111,99,t-5]},open).state.done[0]
 assert.equal(won.how,'Target');assert.ok(won.pnl>100&&won.pnl<110)
})
test('Cash and results always tie: start + booked = cash once everything is closed',()=>{
 let s=P.fresh(100000)
 for(const px of [91,108,100]){s=buy(s,{stop:null,target:null},[100,99,t-50]).state;s=P.close(s,s.open[0].id,px,t,'Closed')}
 const w=P.worth(s,()=>null)
 assert.ok(Math.abs(w.equity-(100000+w.booked))<.03);assert.ok(Math.abs(w.pnl-w.booked)<.03)
})
test('A missing price withholds the account value instead of guessing',()=>{
 const s=buy(P.fresh(100000),{},[100,99,t-5]).state,w=P.worth(s,()=>undefined)
 assert.equal(w.equity,null);assert.equal(w.pnl,null);assert.equal(w.missing,1)
})
test('Days spent away are settled from daily closes, in order',()=>{
 const s=buy(P.fresh(100000),{},[100,99,t-5]).state,d=(day,px)=>[sec(at(day+'T09:15:00')),px]
 const r=P.settle(s,'TCS',[d('2027-01-04',101),d('2027-01-05',94),d('2027-01-06',120)],at('2027-01-09T10:00:00'))
 assert.equal(r.state.done[0].how,'Stop');assert.equal(r.state.done[0].out,94)
 const split=P.settle(s,'TCS',[d('2027-01-04',50),d('2027-01-05',48)],at('2027-01-09T10:00:00'))
 assert.equal(split.state.open[0].rebased,true);assert.equal(split.state.done.length,0)
})
test('A close from before the order was placed cannot fill it',()=>{
 const s=buy(P.fresh(100000),{},null,at('2027-01-04T18:00:00')).state,d=(day,px)=>[sec(at(day+'T09:15:00')),px]
 assert.equal(P.settle(s,'TCS',[d('2027-01-01',98),d('2027-01-04',99)],at('2027-01-04T19:00:00')).state.wait.length,1)
 assert.equal(P.settle(s,'TCS',[d('2027-01-04',99),d('2027-01-05',103)],at('2027-01-06T08:00:00')).state.open[0].px,103)
})
test('Order checks refuse impossible orders in plain words',()=>{
 const s=P.fresh(100000)
 for(const [o,say] of [[{qty:1.5},/whole/],[{qty:0},/whole/],[{stop:101},/below/],[{target:99},/above/],[{qty:5000},/more than the cash/],[{px:null},/No price/]])assert.match(buy(s,o,null,sunday).error,say)
})
test('Size by risk never risks more than asked, nor spends more than there is',()=>{
 assert.equal(P.sizeFor({equity:100000,cash:100000,px:100,stop:95,risk:1}),200)
 assert.equal(P.sizeFor({equity:100000,cash:5000,px:100,stop:99,risk:2}),49)
 assert.equal(P.sizeFor({equity:100000,cash:100000,px:100,stop:120,risk:1}),998)
})
test('Replay never exposes a later day and scores against simply holding',()=>{
 const daily=Array.from({length:200},(_,i)=>[1600000000+i*86400,100+i])
 let g=P.cut(daily,0);assert.equal(g.i,89);assert.equal(P.act(g,'sell'),g)
 g=P.act(g,'buy');while(!P.over(g))g=P.next(g)
 const r=P.score(g);assert.ok(Math.abs(r.you-r.hold)<.2);assert.equal(r.inDays,60)
 assert.equal(P.cut(daily.slice(0,100)),null)
})
test('Saved practice data with the wrong shape is refused, never half-read',()=>{
 assert.equal(P.load({v:1,start:1}),null);assert.equal(P.load(null),null);assert.ok(P.load(P.fresh()))
})
test('The record counts only orders that filled',()=>{
 const r=P.record([{out:110,pnl:10,r:1,stop:90},{out:95,pnl:-5,r:-.5,stop:90},{out:null,pnl:0,how:'Not filled'}])
 assert.equal(r.n,2);assert.equal(r.rate,50);assert.equal(r.avgR,.25)
})
test('A close later on the day of the purchase counts, and one before it does not',()=>{
 const s=buy(P.fresh(100000),{},[100,99,t-5]).state,d=(day,px)=>[sec(at(day+'T09:15:00')),px],later=at('2027-01-04T20:00:00')
 const r=P.settle(s,'TCS',[d('2027-01-01',90),d('2027-01-04',90)],later).state
 assert.equal(r.done[0].how,'Stop');assert.equal(r.done[0].out,90);assert.equal(r.done[0].at,sec(at('2027-01-04T15:30:00')))
 const closing=P.settle(buy(P.fresh(100000),{},null,at('2027-01-04T18:00:00')).state,'TCS',[d('2027-01-05',100)],at('2027-01-05T20:00:00')).state
 assert.equal(P.settle(closing,'TCS',[d('2027-01-05',90)],at('2027-01-05T20:00:00')).state.open.length,1,'bought at the close: that close is not a later price')
})
test('Asking to sell during a session you then miss closes at that day’s close',()=>{
 const s=buy(P.fresh(100000),{stop:null,target:null},[100,99,t-5]).state,asked={...s,open:s.open.map(p=>({...p,leaving:t+60}))}
 const r=P.settle(asked,'TCS',[[sec(at('2027-01-04T09:15:00')),102]],at('2027-01-04T20:00:00')).state
 assert.equal(r.done[0].how,'Closed');assert.equal(r.done[0].out,102)
})
test('A history that stops before the last session is not counted as checked',()=>{
 const rows=[[sec(at('2027-01-01T09:15:00')),90]]
 assert.equal(P.reaches(rows,'2027-01-04'),false);assert.equal(P.reaches(rows,'2027-01-01'),true);assert.equal(P.reaches(undefined,'2027-01-01'),false)
})

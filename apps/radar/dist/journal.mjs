
export function dailyEvents(picks,outcomes,dates){
 const sessions=new Set(dates.slice(-12)),events=[]
 for(const p of picks){
 const o=outcomes[p.id]||{}
 if(['void','skipped'].includes(o.status)||!p.sym)continue
 const data={sym:p.sym,engine:p.engine,origin:'Tripwire',ref:p.ref,stop:p.stop,horizon:p.horizon,score:p.score,targets:p.targets,signal:p.asOf}
 const add=(day,kind,more={})=>{if(day&&sessions.has(day))events.push({...data,day,kind,...more})}
 if(o.status==='pending')add(p.asOf,'Plans')
 if(o.entry>0)add(o.entryDay,'Entries',{entry:o.entry})
 if(o.t1Hit&&o.t1Day)add(o.t1Day,'Targets',{entry:o.entry,exit:o.t1Px,reason:'First target reached'})
 if(o.status==='closed')add(o.exitDay,'Exits',{entry:o.entry,exit:o.exit,reason:o.reason,net:o.rNet})
 }
 return events
}
export function weeklyEvents(picks,dates){
 const days=new Set(dates.slice(-12)),events=[]
 for(const p of picks){
 if(p.voided||!p.symbol)continue
 for(const f of p.fills||[]){
 if(!days.has(f.date)||!['buy','sell'].includes(f.side))continue
 const buy=f.side==='buy'
 events.push({sym:p.symbol,engine:p.screen_id,origin:'Rulebook',day:f.date,kind:buy?'Entries':'Exits',signal:p.first_listed_run,entry:buy?f.price:p.fills.find(x=>x.side==='buy')?.price,exit:buy?null:f.price,reason:buy?'':p.exit_reason,stopPct:p.rule?.stop_pct,targetPct:p.rule?.target_pct,months:p.rule?.max_months,trailing:p.rule?.trailing})
 }
 }
 return events
}
export function sessionLog(d,w,day){
 const rows=[...(d.events||[]),...(w.events||[])].filter(r=>r.day===day)
 const groups={}
 for(const k of ['Plans','Entries','Exits','Targets'])groups[k]=rows.filter(x=>x.kind===k)
 return groups
}
export function jumps(before,after){
 const rows=[]
 for(const x of after){
 const p=before.get(x.sym)
 if(!p?.ts||x.ts<=p.ts||!p.price||x.price===p.price||x.ts-p.ts>180)continue
 const delta=100*(x.price/p.price-1)
 if(Math.abs(delta)>=.5)rows.push({sym:x.sym,delta,ts:x.ts})
 }
 return rows.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))
}

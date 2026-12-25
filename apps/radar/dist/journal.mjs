
export function dailyEvents(picks,outcomes,dates){
 const sessions=new Set(dates.slice(-12)),events=[]
 for(const p of picks){
 const o=outcomes[p.id]||{}
 if(['void','skipped'].includes(o.status)||!p.sym)continue
 // The publication policy is separate from the market gate. Do not emit trading levels.
 const data={sym:p.sym,engine:p.engine,origin:'Tripwire',signal:p.asOf}
 const add=(day,kind)=>{if(day&&sessions.has(day))events.push({...data,day,kind})}
 if(o.status==='pending')add(p.asOf,'Plans')
 if(o.entry>0)add(o.entryDay,'Entries')
 if(o.t1Hit&&o.t1Day)add(o.t1Day,'Targets')
 if(o.status==='closed')add(o.exitDay,'Exits')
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
 events.push({sym:p.symbol,engine:p.screen_id,origin:'Rulebook',day:f.date,kind:buy?'Entries':'Exits',signal:p.first_listed_run})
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

export function recap(groups,origin){
 return Object.fromEntries(Object.entries(groups).map(([k,a])=>[k,origin?a.filter(x=>x.origin===origin).length:a.length]))
}
export function ledgerDate(d,w){return [d.date,w.date].filter(Boolean).sort().at(-1)}

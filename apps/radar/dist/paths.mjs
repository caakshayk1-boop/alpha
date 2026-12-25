
export const host='https://radar.askakshay.com'
export const scans={coil:'coil',turn:'rebound',drive:'impulse'}
export function pathFor(k,v){
 if(k==='stock'&&typeof v==='string'&&/^[A-Z0-9&-]{1,20}$/.test(v))return '/company/'+encodeURIComponent(v)
 if(k==='quant'&&Object.hasOwn(scans,v))return '/scans/'+scans[v]
 if(k==='brief'&&/^\d{4}-\d\d-\d\d$/.test(v))return '/brief/'+v
 if(k==='book'&&(v==='w'||v==='d'))return '/books/'+(v==='w'?'rulebook':'tripwire')
 return ''
}
export function parsePath(path){
 const p=/^\/(company|scans|brief|books)\/([^/]{1,60})\/?$/.exec(path)
 if(!p)return
 let name
 try{name=decodeURIComponent(p[2])}catch{return}
 const [k,v]=p[1]==='company'?['stock',name.toUpperCase()]:p[1]==='brief'?['brief',name]:
 p[1]==='scans'?['quant',Object.keys(scans).find(i=>scans[i]===name.toLowerCase())]:
 ['book',({tripwire:'d',rulebook:'w'})[name]]
 const canonical=pathFor(k,v)
 if(canonical)return {k,v,canonical}
}
export function pastBrief(bar,day){
 const n=bar.history.findIndex(o=>o.nifty_date===day)
 if(n<0)return null
 const row=bar.history[n],previous=bar.history[n-1]?.nifty
 return {day,close:row.nifty,change:previous>0&&Number.isFinite(row.nifty)?(row.nifty/previous-1)*100:null,score:row.score,above:row.above_200dma_pct,vix:row.vix}
}

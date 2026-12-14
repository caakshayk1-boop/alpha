
const ok=Number.isFinite
export const bands=['All','Rising','Rebounds','Pullbacks','Falling']
export function segment(x,y){
 if(x===0||y===0)return 'Flat'
 return x>0?(y>0?'Rising':'Pullbacks'):(y>0?'Rebounds':'Falling')
}
export function diverges(value,median){
 return ok(value)&&ok(median)&&value*median<0&&Math.abs(value-median)>=1
}
export function atlasRows(rows,{period='r1m',sector='All',band='All',saved=new Set(),onlySaved=false,box=null,contrary=false,medians=new Map()}={}){
 const list=[]
 for(const r of rows){
 const x=r[period],y=r.r1d
 if(!ok(x)||!ok(y)||sector!=='All'&&sector!==r.sector||onlySaved&&!saved.has(r.sym))continue
 if(contrary&&!diverges(y,medians.get(r.sector)))continue
 const group=segment(x,y)
 if(band!=='All'&&group!==band)continue
 list.push({r,x,y,group})
 }
 const span=k=>Math.ceil(list.reduce((v,p)=>Math.max(v,Math.abs(p[k])),1))
 const sx=span('x'),sy=span('y')
 const scaled=(v,limit,knee)=>Math.asinh(v/knee)/Math.asinh(limit/knee)
 const zoom=band!=='All',left=['Rebounds','Falling'].includes(band),bottom=['Pullbacks','Falling'].includes(band)
 for(const p of list){
 const tx=scaled(p.x,sx,period==='r1y'?12:period==='r1w'?2:4),ty=scaled(p.y,sy,.9)
 p.u=zoom?.01+.98*((left?1:0)+tx):.5+.49*tx
 p.v=zoom?.02+.96*((bottom?0:1)-ty):.5-.48*ty
 p.inside=!box||p.u>=box[0]&&p.u<=box[2]&&p.v>=box[1]&&p.v<=box[3]
 }
 list.sort((a,b)=>Math.abs(b.y)-Math.abs(a.y)||a.r.sym.localeCompare(b.r.sym))
 return {list,chosen:box?list.filter(p=>p.inside):list,sx,sy,zoom,left,bottom}
}
export function rectangle(a,b){return [Math.min(a.u,b.u),Math.min(a.v,b.v),Math.max(a.u,b.u),Math.max(a.v,b.v)]}
export function snapshot(rows,day,at){
 return {day,at,values:Object.fromEntries(rows.filter(r=>r.price>0&&ok(r.price)).map(r=>[r.sym,[r.price,r.ts||0]]))}
}
export function differences(rows,base,day){
 if(!base?.values||!base.day||day<base.day)return []
 const result=[]
 for(const r of rows){
 const [px,t]=base.values[r.sym]||[]
 if(!(px>0&&r.price>0)||day===base.day&&r.ts&&r.ts<t)continue
 const delta=100*(r.price/px-1)
 if(Math.abs(delta)<.005)continue
 result.push({r,px,delta})
 }
 return result.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))
}

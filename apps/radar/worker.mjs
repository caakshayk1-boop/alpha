import {sources,loadRaw,sectors,breadth} from './dist/feed.mjs'

const pending=new Map()
function json(obj,ttl=0,status=200){return Response.json(obj,{status,headers:{'cache-control':ttl?'public, max-age='+ttl:'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'"}})}
async function cache(key,task){
 const req=new Request('https://radar.askakshay.com/cache/v1/'+key)
 let hit=await caches.default.match(req)
 if(hit)return hit
 if(!pending.has(key))pending.set(key,task().then(async r=>{if(r.ok)await caches.default.put(req,r.clone()).catch(()=>{});return r}).finally(()=>pending.delete(key)))
 return (await pending.get(key)).clone()
}
function feed(k){
 return cache('feed/'+k,async()=>json(await loadRaw(k),['news','wire'].includes(k)?300:1200))
}
// The model selects an editorial contrast from grounded statements only.
function candidates(s,b){
 const a=breadth(s.rows),se=sectors(s.rows),decline=a.down>a.up
 let list=[`Decliners ${decline?'outnumbered':'did not outnumber'} advancers in the wider screen.`,`${se.filter(x=>x.median<0).length} of ${se.length} sector medians finished below zero.`,`${se.at(-1).name} trailed ${se[0].name} by ${(se[0].median-se.at(-1).median).toFixed(2)} percentage points.`]
 if(s.date===b.nifty_date&&b.history.length>1){
 let d=(b.nifty/b.history.at(-2).nifty-1)*100
 if(Math.abs(d)<.1)list.unshift(`The index barely moved, but ${Math.max(a.up,a.down)} companies finished ${decline?'lower':'higher'}.`)
 else if((d>0)===decline)list.unshift('The Nifty and the balance of the wider market moved in opposite directions.')
 else list.unshift('The Nifty’s move was echoed by the balance of stocks across the wider market.')
 if(b.drawdown_pct>0&&b.drawdown_pct<5&&b.above_200dma_pct<50)list.push('The index was within 5% of its yearly high while fewer than half of the barometer’s constituents held their 200-day average.')
 }
 return list
}
async function synopsis(env){
 const [s,b]=await Promise.all(['screen','bar'].map(async k=>(await feed(k)).json()))
 const statements=candidates(s,b)
 return cache('brief-v3/'+s.date+'-'+breadth(s.rows).up+'-'+b.nifty_date,async()=>{
 let why='missing-ranks'
 try{
 const out=await env.AI.run('@cf/baai/bge-reranker-base',{
   query:'What explains the contrast between the Nifty index, stock market breadth and the strongest or weakest sectors at the close?',
   contexts:statements.map(text=>({text})),top_k:statements.length
 })
 const scores=out?.response??out?.data??out
 const ids=[...new Set(scores.slice().sort((a,b)=>b.score-a.score).map(o=>Number(o.id??o.index??o.document_id)).filter(id=>Number.isInteger(id)&&id>=0&&id<statements.length))]
 if(ids.length>=2)return json({date:s.date,source:'workers-ai',model:'bge-reranker-base',text:ids.slice(0,2).map(i=>statements[i]).join(' ')},21600)
 }catch(err){why=String(err?.message||'').match(/\b\d{3,6}\b/)?.[0]||'model-unavailable'}
 return json({date:s.date,source:'fallback',reason:why,text:null},900)
 })
}
async function handle(request,env){
 const {pathname:path}=new URL(request.url)
 if(!path.startsWith('/api/'))return env.ASSETS.fetch(request)
 if(!['GET','HEAD'].includes(request.method))return json({error:'Read only'},0,405)
 if(path==='/api/health')return json({ok:true,app:'radar',sources:Object.keys(sources).length,ai:!!env.AI})
 try{
 if(path==='/api/synopsis')return await synopsis(env)
 let field=path.match(/^\/api\/feed\/([a-z]+)$/)?.[1]
 if(field&&Object.hasOwn(sources,field))return await feed(field)
 return json({error:'Missing route'},0,404)
 }catch{return json({error:'Feed temporarily unavailable'},0,503)}
}

export {candidates}; export default {fetch:handle}

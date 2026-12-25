import {discover,measures} from './dist/quant.mjs'
import {overlay} from './dist/session.mjs'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function read(path){
 for(let i=0;i<4;i++){
 try{
 const r=await fetch('https://radar.askakshay.com/api/'+path,{signal:AbortSignal.timeout(25000)})
 if(r.ok){
 const data=await r.json()
 if(path==='tape'){
 // During a rollout, a previous edge response can outlive the new assets.
 if(hasGlobalQuotes(data))return data
 console.log('Radar check waiting for current quote set',Object.keys(data.tape||{}))
}else if(!path.startsWith('feed/screen')||data.rows?.some(row=>measures(row)))return data
else
 console.log('Radar check waiting for complete closing screen',data.date,data.rows?.length,Object.keys(data.rows?.[0]||{}).join(','))
 }
 else console.log('Radar check',path,r.status)
 }catch{}
 await wait(4000)
 }
 return {}
}
const [p,s,b,h]=await Promise.all(['session','feed/screen?schema=prism','history?s=INFY','headlines'].map(read))
const {trades,c,newest,oldest}=overlay(s.rows?s:{rows:[]},p)
console.log('Radar check session',new Date().toISOString(),c.phase,p.count,p.parts,'session matches',trades.length,'closing screen',s.date,s.rows?.length,'trade range',oldest?new Date(oldest*1000).toISOString():'—',newest?new Date(newest*1000).toISOString():'—')
console.log('Radar check tape',JSON.stringify(p.tape),'lines',Object.keys(p.lines||{}).length)
console.log('Radar check INFY bars',b.daily?.length,b.day?.length,'news',h.length,h[0]?.date)
if(trades.length>50){
 const a=await read('synopsis?mode=session')
 console.log('Radar check brief',a.source,a.date,a.asOf,a.text)
}
if(!p.count||!p.tape?.NIFTY||!b.daily?.length||!h.length||!s.rows?.length)throw Error('Missing data on the public domain')
if(c.active&&trades.length<s.rows.length*.5)throw Error('Session coverage under 50%')


function hasGlobalQuotes(stream){
 const ref=stream?.reference?.MYRINR
 const age=Date.now()-Date.parse(ref?.day)
 const fallback=Number.isFinite(ref?.value)&&ref.value>0&&age>=0&&age<8*86400000
 return ['USDINR','MYRINR','SILVER','GOLD'].every(k=>stream?.tape?.[k]?.[0]>0||(k==='MYRINR'&&fallback))
}
const stream=await read('tape')
if(!hasGlobalQuotes(stream))throw Error('Missing FX or precious metals')
console.log('Radar tape check',new Date(stream.checked).toISOString(),Object.keys(stream.tape).join(' '),'points',stream.lines.NIFTY?.length,'MYR/INR',stream.tape.MYRINR?'tick':'ECB reference '+stream.reference.MYRINR.day)
// The chart's history: a company since it began trading, and an index.
for(const q of ['RELIANCE&span=max','%5ENIFTY&span=2y']){
 const x=await read('chart?s='+q)
 if(!x.ok||x.d?.length<(q.includes('max')?5000:300)||!x.o.some(v=>v!==null))throw Error('Price history is short: '+q)
 console.log('Radar chart check',q,x.d.length,'days')
}
// The summary under the chart: both paper books answered, and no planned stop or target left Radar.
{
 const x=await read('position?s=CUPID')
 if(!x.ok||!Array.isArray(x.positions)||x.missing.length)throw Error('Paper positions did not answer')
 if(x.positions.some(v=>'stop' in v||v.state==='open'&&'targets' in v))throw Error('A planned trading level is published')
 console.log('Radar position check',x.positions.length,'rows')
}
for(const f of ['tokens.css','night.mjs','card.mjs','assets/maskable.png','stack.css','stacks.mjs','prism.css','atlas.mjs','quant.mjs','quant-worker.mjs','assets/fold.svg','assets/grain.svg','edition.css','assets/it.woff2','terminal.css','journal.mjs','snapshot.mjs','briefing.mjs','research.mjs','studio.css','assets/bricolage-grotesque.woff2','assets/instrument-sans.woff2','motion.mjs','lens.mjs','power-chart.mjs','power-chart.css']){
 const r=await fetch('https://radar.askakshay.com/'+f)
 if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('Missing '+f)
}
// Compare the public document with the exact script and style versions in the release.
const builtIndex=(await import('node:fs')).readFileSync(new URL('./dist/index.html',import.meta.url),'utf8')
const versioned=name=>{
 const prefix='/'+name+'?v='
 const asset=builtIndex.split('"').find(value=>value.startsWith(prefix))
 if(!asset||!/^[-\w]+$/.test(asset.slice(prefix.length)))throw Error('Missing release version for '+name)
 return asset
}
const appPath=versioned('app.mjs'),appV=appPath.split('?v=')[1]
const html=await (await fetch('https://radar.askakshay.com/?v='+appV,{cache:'no-store'})).text()
for(const name of ['tokens.css','edition.css','pro.css','app.mjs']){
 const file=versioned(name)
 if(!html.includes('"'+file+'"'))throw Error('Edition asset does not match release: '+file)
}
const script=await (await fetch('https://radar.askakshay.com'+appPath,{cache:'no-store'})).text()
for(const feature of ['function indexTile(','function discoverPanel(','function screenReady(','setInterval(rapid,5000)','function freezeReport(','function refreshHeat(','function heatSummary(']){
 if(!script.includes(feature))throw Error('Missing app feature: '+feature)
}
for(const path of ['/markets','/watch','/news','/books','/settings','/search','/learn/cap','/company/HDFCBANK/alert']){
 const res=await fetch('https://radar.askakshay.com'+path)
 if(!res.ok||!(await res.text()).includes('src="/app.mjs?v='+appV+'"'))throw Error('Missing app route '+path)
}
console.log('Radar check Edition and tab links ready')
const [daily,weekly,research]=await Promise.all(['feed/daily?schema=paper2','feed/weekly?schema=paper2','research?s=INFY&q=peers'].map(read))
if(!daily.events||!weekly.events||!research.lines?.length)throw Error('Missing journal or research data')
console.log('Radar terminal',daily.date,weekly.date,research.source,research.date,research.lines.length)

const scans=discover(s.rows)
console.log('Radar check scans',scans.count,scans.coil.length,scans.turn.length,scans.drive.length)
if(!scans.count)throw Error('No eligible companies')
for(const k of ['coil','turn','drive']){
 const item=scans[k][0]
 if(item){
 const response=await read('research?s='+encodeURIComponent(item.x.sym)+'&q='+k)
 console.log('Radar check evidence',k,item.x.sym,response.source,response.date,response.lines?.length)
 if(!response.lines?.length||response.date!==s.date)throw Error('Missing scan evidence for '+k)
 }
}

const refreshed=await read('synopsis?focus=prices&day='+encodeURIComponent(s.date))
console.log('Radar check price brief',refreshed.date,refreshed.source,refreshed.text)
if(refreshed.date!==s.date||!refreshed.text||/sector median/i.test(refreshed.text))throw Error('Missing updated price brief')

import {recap,sessionLog,ledgerDate} from './dist/journal.mjs'
import {breadth} from './dist/feed.mjs'
const release=await (await fetch('https://radar.askakshay.com/edition.json?edition=paper2')).json()
for(const f of [release.daily,release.weekly,daily,weekly]){
 if(!f.paperOnly||/"(?:entry|stop|exit|ref|targets?|stopPct|targetPct|t1R|t2R|horizon|checks)":/i.test(JSON.stringify(f)))throw Error('Trading levels in published paper record')
}
const map=await (await fetch('https://radar.askakshay.com/sitemap.xml')).text()
if(!map.includes('<loc>https://radar.askakshay.com/</loc>'))throw Error('Missing sitemap')
console.log('Radar paper verified',JSON.stringify(breadth(s.rows)),JSON.stringify(recap(sessionLog(daily,weekly,ledgerDate(daily,weekly)))),release.gate.on)

for(const path of ['/company/HDFCBANK','/scans/coil','/brief/'+s.date,'/books/tripwire','/books/rulebook']){
 const url='https://radar.askakshay.com'+path
 // One edge can serve the previous release for some seconds after the new one is up: wait for this version, then judge.
 let html=''
 for(let i=0;i<8;i++){html=await (await fetch(url)).text();if(html.includes('src="/app.mjs?v='+appV+'"'))break;await wait(5000)}
 if(!map.includes('<loc>'+url+'</loc>')||!html.includes('rel="canonical" href="'+url+'"')||!html.includes('property="og:image"'))throw Error('Missing public page '+path)
 if(html.includes('<base ')||html.includes('="./')||!html.includes('src="/app.mjs?v='+appV+'"'))throw Error('Nested route assets '+path)
 const link=html.match(/<meta property="og:image" content="([^"]+)"/)[1]
 const image=await fetch(link)
 const bytes=new DataView(await image.arrayBuffer())
 if(image.headers.get('content-type')!=='image/png'||bytes.getUint32(0)!==0x89504e47||bytes.getUint32(16)!==1200||bytes.getUint32(20)!==630)throw Error('Invalid social preview '+path)
 console.log('Radar check public page and PNG',path,bytes.byteLength)
}

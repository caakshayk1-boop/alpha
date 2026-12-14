import {overlay} from './dist/session.mjs'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function read(path){
 for(let i=0;i<4;i++){
 try{
 const r=await fetch('https://radar.askakshay.com/api/'+path,{signal:AbortSignal.timeout(25000)})
 if(r.ok)return await r.json()
 console.log('Radar check',path,r.status)
 }catch{}
 await wait(4000)
 }
 return {}
}
const [p,s,b,h]=await Promise.all(['session','feed/screen','history?s=INFY','headlines'].map(read))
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


const stream=await read('tape')
console.log('Radar tape check',new Date(stream.checked).toISOString(),Object.keys(stream.tape).join(' '),'points',stream.lines.NIFTY?.length)
if(!['USDINR','MYRINR','SILVER','GOLD'].every(k=>stream.tape[k]))throw Error('Missing FX or precious metals')
for(const f of ['stack.css','stacks.mjs','atlas.css','atlas.mjs','terminal.css','journal.mjs','snapshot.mjs','research.mjs','studio.css','assets/bricolage-grotesque.woff2','assets/instrument-sans.woff2','motion.mjs','lens.mjs']){
 const r=await fetch('https://radar.askakshay.com/'+f)
 if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('Missing '+f)
}
const html=await (await fetch('https://radar.askakshay.com/?v=atlas')).text()
const script=await (await fetch('https://radar.askakshay.com/app.mjs?v=a1')).text()
if(!html.includes('atlas.css?v=a1')||!script.includes('function mountAtlas('))throw Error('Atlas not deployed')
console.log('Radar check market atlas ready')
const [daily,weekly,research]=await Promise.all(['feed/daily','feed/weekly','research?s=INFY&q=peers'].map(read))
if(!daily.events||!weekly.events||!research.lines?.length)throw Error('Missing journal or research data')
console.log('Radar terminal',daily.date,weekly.date,research.source,research.date,research.lines.length)

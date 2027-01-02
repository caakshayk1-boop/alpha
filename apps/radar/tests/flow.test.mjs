import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {flow} from '../dist/flow.mjs'
import {sitemap} from '../editions.mjs'
const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
test('every module and stylesheet the page can load is kept for offline use',()=>{
 const sw=read('sw.js'),seen=new Set()
 const visit=f=>{if(seen.has(f))return;seen.add(f);for(const m of read(f).matchAll(/(?:from|import\()\s*['"]\.\/([\w-]+\.mjs)/g))visit(m[1])}
 visit('app.mjs')
 const styles=[...read('index.html').matchAll(/\/([\w-]+\.css)\?/g)].map(m=>m[1])
 for(const f of [...seen,...styles])assert.ok(sw.includes(`'./${f}'`)||['sculpt.mjs','open-trades.mjs'].includes(f),f+' is missing from sw.js')
 for(const f of [...sw.matchAll(/'\.\/([\w./-]+)'/g)].map(m=>m[1]))assert.ok(existsSync(new URL('../dist/'+f,import.meta.url))||existsSync(new URL('../dist/'+f+'.html',import.meta.url)),f+' is cached but absent')
})
test('first load does not pull in the later layer',()=>{
 const app=read('app.mjs')
 for(const f of ['flow','leaf','report','practice','replay'])assert.doesNotMatch(app,new RegExp(`^import .*\\./${f}\\.mjs`,'m'))
})
test('privacy and help pages exist, name the contact and are in the sitemap',()=>{
 for(const f of ['privacy.html','support.html']){const h=read(f);assert.match(h,/<h1>/);assert.match(h,/mailto:/);assert.doesNotMatch(h,/<script/)}
 const xml=sitemap({screen:{rows:[],date:'2027-01-01'},bar:{history:[]}});assert.match(xml,/\/privacy</);assert.match(xml,/\/support</)
})
// A stand-in for the page, enough to read what the layer writes.
function make(stored={},over={}){
 const mem=new Map(Object.entries(stored))
 globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)}
 globalThis.addEventListener??=()=>{};globalThis.document={addEventListener(){},querySelector:()=>null,body:{classList:{contains:()=>true}}}
 const row=(sym,o={})=>({sym,name:sym+' Ltd',sector:'IT',price:100,r1d:0,atr_pct:2,mcap_cr:9000,high52:200,vol_spike:1,liquid:true,...o})
 const stocks=[row('A',{r1d:8}),row('B',{price:199}),row('C',{vol_spike:4}),row('D',{r1d:-1}),row('E'),row('SMALL',{r1d:19,mcap_cr:300})]
 const c={$:()=>null,esc:String,ic:()=>'',btn:(a,t)=>`[${a}|${t}]`,fmt:(n,d=2)=>Number(n).toFixed(d),ru:n=>Number.isFinite(n)?'₹'+n:'—',pct:n=>n+'%',pnl:String,sign:String,color:n=>n>0?'pos':n<0?'neg':'',price:String,val:(a,b)=>a+b,date:String,stamp:String,tabs:()=>'',arrow:()=>'',term:String,inlinePrice:String,symTitle:String,empty:(a,b)=>a+b,toast(){},show(){},refresh(){},queueLine(){},sparkFor:()=>'',newsRow:x=>x.title,median:()=>0,models:{coil:{name:'Coil',short:'Quiet'},turn:{},drive:{}},
  stocks,by:new Map(stocks.map(x=>[x.sym,x])),D:{screen:{rows:stocks,date:'2027-01-01'}},saved:new Set(),alerts:[],notes:{},stories:[],pool:null,pack:null,panel:{},guided:true,clock:()=>({active:false,session:'2027-01-01'}),nextOpen:()=>'Mon',reduced:()=>true,...over}
 return {f:flow(c),mem,c}
}
test('what stands out gives the measured reason, once per company, and leaves small companies out',()=>{
 const h=make().f.worth()
 assert.match(h,/stock:A\|[^\]]*4\.0 times its usual daily range/);assert.match(h,/stock:B\|[^\]]*0\.5% below its 52-week high/);assert.match(h,/stock:C\|[^\]]*4\.0 times its usual volume/)
 assert.doesNotMatch(h,/SMALL/);assert.match(h,/Not recommendations/)
})
test('a sector strip needs five priced companies and says where this one ranks',()=>{
 const {f}=make();assert.match(f.peers('D'),/weakest of/);assert.equal(make({}, {stocks:[],by:new Map()}).f.peers('D'),'')
})
test('damaged practice data starts clean instead of breaking the page',()=>{
 for(const bad of ['{','null','{"v":1}','[]','{"v":1,"start":1,"cash":1,"open":[null],"wait":[],"done":[],"marks":[]}'])assert.match(make({'rd:practice':bad}).f.practice(),/Practise without money/)
})
test('a missing price withholds the total rather than guessing it',()=>{
 const s={v:1,start:100000,cash:50000,seq:2,began:1,open:[{id:1,sym:'GONE',qty:1,px:10,ts:1,fee:0,stop:null,target:null,why:''}],wait:[],done:[],marks:[]}
 const h=make({'rd:practice':JSON.stringify(s)}).f.practice();assert.match(h,/total is withheld/);assert.match(h,/In shares —/);assert.doesNotMatch(h,/NaN|undefined/)
})
test('an order cancelled while past prices load stays cancelled',async()=>{
 const placed=Date.parse('2026-12-31T20:00:00+05:30')/1000
 const s={v:1,start:100000,cash:100000,seq:2,began:1,open:[],wait:['A','B'].map((sym,i)=>({id:i+1,sym,qty:1,stop:null,target:null,why:'',asked:100,placed})),done:[],marks:[]}
 const send=[],was=globalThis.fetch;globalThis.fetch=u=>new Promise(r=>send.push(()=>r({ok:true,json:async()=>({symbol:u.slice(-1),daily:[[Date.parse('2027-01-01T09:15:00+05:30')/1000,100]]})})))
 try{
  const {f,mem}=make({'rd:practice':JSON.stringify(s)}),done=f.away()
  f.act('pCancel','1');while(send.length){send.shift()();await new Promise(r=>setTimeout(r,5))}await done
  const end=JSON.parse(mem.get('rd:practice'));assert.deepEqual(end.wait,[]);assert.deepEqual(end.open.map(p=>p.sym),['B']);assert.equal(end.checked,'2027-01-01')
 }finally{globalThis.fetch=was}
})

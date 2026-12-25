import {test} from 'node:test'
import assert from 'node:assert/strict'
import {leaders,dayChange,reorder,search,clusters,sectionAt,terms} from '../dist/night.mjs'
import {trailing} from '../dist/lens.mjs'
import worker from '../worker.mjs'
const rows=['A','B','C','D','E','F'].map((sym,i)=>({sym,name:sym,r1d:[2,1,-3,4,6,8][i],price:10}))
test('Today ranks absolute moves and switches to personal at exactly three stars',()=>{
 const before=structuredClone(rows)
 assert.deepEqual(leaders(rows,new Set(['A','B'])).list.map(x=>x.sym),['F','E','D','C','A'])
 assert.deepEqual(leaders(rows,new Set(['A','B','C'])).list.map(x=>x.sym),['C','A','B'])
 assert.deepEqual(leaders(rows,new Set(['X','Y','Z'])),{personal:true,list:[]})
 assert.deepEqual(rows,before)
})
test('search prioritises exact symbols and recognises incomplete or mistyped names',()=>{
 const data=[{sym:'ICICIGI',name:'ICICI Lombard General Insurance Company',mcap_cr:3000},{sym:'RELIANCE',name:'Reliance Industries'},{sym:'RPOWER',name:'Reliance Power'}]
 assert.equal(search(data,'relince',new Set(),[])[0].sym,'RELIANCE')
 assert.equal(search(data,'reliance',new Set(['RPOWER']),[])[0].sym,'RELIANCE')
 assert.deepEqual(search(data,'',new Set(['RPOWER']),['RELIANCE']).map(x=>x.sym),['RPOWER','RELIANCE','ICICIGI'])
})
test('watchlist reorders either direction without removing unavailable symbols',()=>{
 const a=new Set(['A','B','C'])
 assert.deepEqual(reorder(a,'B','A'),['B','A','C'])
 assert.deepEqual(reorder(a,'A','C'),['B','C','A'])
 assert.deepEqual(reorder(a,'Z','C'),[...a])
})
test('a portfolio daily change uses the prior close and hides incomplete totals',()=>{
 assert.equal(dayChange([{mark:110,x:{r1d:10}},{mark:80,x:{r1d:-20}}]),-10)
 assert.equal(dayChange([{mark:null}]),null)
 assert.equal(dayChange([]),null)
})
test('news groups collapse repeated links and retain different sources in the last day',()=>{
 const now=Date.now(),a={title:'Example updates results',date:new Date(now-100).toISOString(),syms:['XYZ'],url:'a'}
 const r=clusters([a,a,{...a,url:'b',syms:[],category:'Companies'},{...a,url:'c',date:new Date(now-86400001).toISOString()},{...a,url:'d',archived:true}],now)
 assert.equal(r.length,1)
 assert.deepEqual(r[0][1].map(s=>s.url),['a','b'])
})
test('older links and new tab paths resolve, terms have a definition and example',()=>{
 assert.equal(sectionAt('/watch/'),'watch')
 assert.equal(sectionAt('/books'),'strategies')
 assert.equal(sectionAt('/','#markets'),'markets')
 assert.equal(sectionAt('/','#constructor'),'home')
 for(const item of Object.values(terms))assert.ok(item.length===3&&item.every(Boolean))
})
test('company chart windows preserve actual observations across leap years',()=>{
 const points=[2018,2019,2020,2023,2024].map(y=>[Date.UTC(y,2,1)/1000,y])
 assert.equal(trailing(points,'1Y').length,2)
 assert.equal(trailing(points,'5Y').length,4)
})
test('the worker handles internal links with the same app shell and refuses writes',async()=>{
 const env={ASSETS:{fetch:async req=>new Response(new URL(req.url).pathname)}}
 for(const path of ['/markets','/watch','/news','/books','/settings','/search','/learn/cap','/company/M%26M/alert']){
  const req=new Request('https://radar.askakshay.com'+path)
  assert.equal(await (await worker.fetch(req,env)).text(),'/')
  assert.equal((await worker.fetch(new Request(req,{method:'POST'}),env)).status,405)
 }
})

import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
test('Today static JS and CSS stay below the compressed launch budgets',()=>{
 const read=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8')
 const modules=new Set()
 function visit(file){
  if(modules.has(file))return
  modules.add(file)
  for(const match of read(file).matchAll(/^import\s+.*?from\s+['"]\.\/([^'"]+)['"]/gm))visit(match[1])
 }
 visit('app.mjs')
 const html=read('index.html')
 const css=[...html.matchAll(/rel="stylesheet" href="\/([^"?]+\.css)/g)].map(m=>m[1])
 const bytes=files=>[...files].reduce((n,f)=>n+gzipSync(read(f),{level:9}).length,0)
 console.log('Today gzip bytes',bytes(modules),'JS',bytes(css),'CSS')
 assert.ok(modules.size>10&&css.includes('tokens.css'))
 assert.ok(bytes(modules)<=90*1024)
 assert.ok(bytes(css)<=25*1024)
})


import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {parsePath,pathFor,host,pastBrief} from '../dist/paths.mjs'
import {sitemap,publication} from '../editions.mjs'
const file=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const data=JSON.parse(file('edition.json'))
const env={ASSETS:{fetch:async r=>new Response(file(new URL(r.url).pathname==='/'?'index.html':'assets/press.bin'))}}
const feed=async k=>Response.json(data[k])
const visit=(p,method='GET')=>publication(new Request(host+p,{method}),env,feed,(_,go)=>go())
test('all listed companies have reversible, encoded canonical URLs',()=>{
 for(const x of data.screen.rows)assert.equal(parsePath(pathFor('stock',x.sym)).v,x.sym)
 assert.equal(pathFor('stock','M&M'),'/company/M%26M')
 assert.equal(parsePath('/scans/impulse').v,'drive')
 assert.equal(parsePath('/scans/rebound').v,'turn')
 for(const path of ['/company/..','/company/abc%2fdef','/brief/aaa','/scans/__proto__','/books/constructor','/company/%c3'])assert.equal(parsePath(path),undefined)
})
test('public pages carry unique canonical metadata and genuine PNG share cards',async()=>{
 const xml=sitemap(data)
 for(const path of [pathFor('stock',data.screen.rows[0].sym),'/scans/coil','/scans/rebound','/scans/impulse','/books/rulebook','/books/tripwire','/brief/'+data.screen.date]){
 assert.ok(xml.includes('<loc>'+host+path+'</loc>'))
 const response=await visit(path)
 assert.equal(response.status,200)
 const html=await response.text()
 assert.equal(html.match(/rel="canonical"/g)?.length,1)
 assert.equal(html.match(/property="og:image"/g)?.length,1)
 assert.ok(html.includes('rel="canonical" href="'+host+path+'"'))
 assert.doesNotMatch(html,/<base |(?:src|href)="\.\//)
 for(const [,asset] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
 const resolved=new URL(asset,host+path)
 assert.ok(!resolved.pathname.startsWith(path.split('/').slice(0,2).join('/')+'/')||resolved.pathname===path)
 }
 assert.match(html,/<script type="module" src="\/app\.mjs/)
 const r=await visit('/og'+path+'.png'),b=new DataView(await r.arrayBuffer())
 assert.equal(r.headers.get('content-type'),'image/png')
 assert.ok(b.byteLength>6000)
 assert.equal(b.getUint32(0),0x89504e47)
 assert.equal(b.getUint32(16),1200);assert.equal(b.getUint32(20),630)
 }
})
test('invalid resources return a real 404 and symbols normalise',async()=>{
 for(const path of ['/company/MISSINGCODE','/scans/fake','/brief/2021-02-31','/og/company/INVALIDSYM.png'])assert.equal((await visit(path)).status,404)
 assert.equal((await visit('/company/infy/')).headers.get('location'),host+'/company/INFY')
 assert.equal((await visit('/scans/coil','HEAD')).body,null)
})
test('dated archive never silently substitutes current figures',async()=>{
 const old=data.bar.history.at(-2)
 assert.equal(pastBrief(data.bar,old.nifty_date).close,old.nifty)
 const text=await (await visit('/brief/'+old.nifty_date)).text()
 assert.ok(text.includes('name="radar-record"'))
 assert.ok(text.includes('Market brief · '+old.nifty_date))
 assert.ok(!text.includes('Market brief · '+data.screen.date))
})

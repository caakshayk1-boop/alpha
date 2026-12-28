import test from 'node:test'
import assert from 'node:assert/strict'
import {onTopic} from '../topics.mjs'
const t=(title,syms=[])=>onTopic({title,syms})
test('News keeps market, policy and company stories',()=>{
 assert.ok(t('Rupee rises 14 paise to 92.24 against US dollar in early trade'))
 assert.ok(t('RBI Repo Rate Hiked to 6% After Three Years: Home, Car and Personal Loan EMIs May Increase'))
 assert.ok(t('Price Action: Gland Pharma falls after USFDA EIR',['GLAND']))
 assert.ok(t('Asian stocks rise as AI optimism offsets fresh U.S. chip-export curbs'))
})
test('News drops procedural notices, explainers and stories that only matched a search word',()=>{
 assert.ok(!t('Appeal No. 7155 of 2026 filed by Heera Lal Khatri'))
 assert.ok(!t('SEBI Order for Compliance - Notice of Attachment of Demat Account and Mutual Fund Folios for Recovery Certificate No. 1'))
 assert.ok(!t('What Is Repo Rate? How RBI Interest Rate Changes Affect Home Loans and EMIs'))
 assert.ok(!t('AED to INR Rate Today: UAE Dirham Holds Near ₹25.15 as Strong Dollar Weighs on Rupee'))
 assert.ok(!t('ATHER ENERGY LIMITED Option Chain',['ATHERENERG']))
 assert.ok(!t('Delivery rider walks 20 km to return a lost wallet'))
})
test('News drops routine regulator notices and counts one story once (28 Dec 2026)',async()=>{
 assert.ok(!t('Money Market Operations as on December 27, 2026'))
 assert.ok(!t('Directions under Section 35A read with Section 56 of the Banking Regulation Act, 1949 - Innovative Co-operative Urban Bank Limited, New Delhi - Extension of Period'))
 const {freshList}=await import('../worker.mjs')
 const list=freshList([{title:'RBI cuts repo',date:'2026-12-28T10:00:00Z',url:'https://rbi.org.in/a'},{title:'RBI cuts repo',date:'2026-12-28T10:00:00Z',url:'https://www.rbi.org.in/a'},{title:'Nifty ends higher',date:'2026-12-28T11:00:00Z'}])
 assert.deepEqual(list.map(x=>x.title),['Nifty ends higher','RBI cuts repo'])
})
test('News serves the last list at once while a fresh one builds',async()=>{
 const src=(await import('node:fs')).readFileSync(new URL('../worker.mjs',import.meta.url),'utf8')
 assert.match(src,/ctx\.waitUntil\(build/)
 assert.match(src,/headlines\(env,ctx\)/)
})
test('Stored news and wire feeds drop the same notices',async()=>{
 const {noisy}=await import('../topics.mjs')
 assert.ok(noisy({title:'Money Market Operations as on December 24, 2026'}));assert.ok(!noisy({title:'Nifty ends higher'}))
 const src=(await import('node:fs')).readFileSync(new URL('../worker.mjs',import.meta.url),'utf8')
 assert.match(src,/raw=raw\.filter\(x=>!noisy\(x\)\)/)
})

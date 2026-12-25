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

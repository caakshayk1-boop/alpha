import test from 'node:test'
import assert from 'node:assert/strict'
import {screenRows,trace,linkNames,holdings,presets} from '../dist/desk.mjs'
const rows=[{sym:'INFY',name:'Infosys Ltd.',roce:40,pe:21,sma200:1000,price:1200},{sym:'TCS',name:'Tata Consultancy Services Ltd.',roce:35,pe:null,sma200:100,price:2500}]
test('conditions intersect and exclude missing data',()=>{
 assert.deepEqual(screenRows(rows,presets['Quality trend']),[rows[0]])
 assert.deepEqual(screenRows(rows,['watch','trend'],[],new Set(['TCS'])),[rows[1]])
 assert.deepEqual(screenRows(rows,['overlap'],[{sym:'TCS',engines:[{}]},{sym:'INFY',engines:[{},{}]}]),[rows[0]])
})
test('paper positions exclude unavailable holdings from both cost and value',()=>{
 const a=holdings({INFY:{qty:3,avg:1190},OTHER:{qty:1,avg:22}},new Map([['INFY',rows[0]]]))
 assert.equal(a.n,1);assert.equal(a.value,3600);assert.equal(a.cost,3570);assert.equal(a.profit,30)
})
test('flat plots, extremes and one-point charts',()=>{
 assert.equal(trace([[0,1]]),null);assert.equal(trace([[0,10],[1,10]]).line,'0,160 1000,160')
 assert.deepEqual(trace([[0,3],[1,5],[2,2]]).coords[1],[500,15])
})
test('story linking keeps source symbols and matches whole company names',()=>{
 const n=linkNames(rows,[{title:'Infosys, TCS in focus',syms:['OTHER']},{title:'TCSX',syms:[]}])
 assert.deepEqual(n[0].syms,['OTHER','INFY','TCS']);assert.deepEqual(n[1].syms,[])
})

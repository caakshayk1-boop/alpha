import test from 'node:test'
import assert from 'node:assert/strict'
import {checkNote} from '../worker.mjs'
const facts=['The Nifty moved +0.24% while advancers led by 66 stocks.','519 shares rose, 453 fell and 25 were flat.','Healthcare had the strongest median move at +0.90% and Real Estate the weakest at -1.10%.']
test('a written close note passes only when every number comes from the facts',()=>{
 assert.equal(checkNote('More shares rose than fell, 519 against 453. The Nifty moved +0.24%, with Healthcare strongest at +0.90% and Real Estate weakest at -1.10%.',facts),'')
 assert.equal(checkNote('Stocks rose broadly: 520 gained while 453 fell and the Nifty moved +0.24% overall on the day.',facts),'number:520')
})
test('a note that gives a cause, a forecast or advice is dropped',()=>{
 assert.equal(checkNote('The Nifty moved +0.24% because of RBI news, and 519 shares rose while 453 fell on the day.',facts),'words')
 assert.equal(checkNote('With 519 up and 453 down, investors should buy Healthcare, which moved +0.90% on the day.',facts),'words')
 assert.equal(checkNote('Up.',facts),'length')
 assert.equal(checkNote(undefined,facts),'empty')
})
test('a note that grades a figure is dropped',()=>{
 const f=['P/E valuation was 18.60×, below the Information Technology peer median of 27.00× (40 peers).','RSI momentum was 83.10, above the Information Technology peer median of 50.00 (40 peers).']
 assert.equal(checkNote('Valuation risk is relatively low at 18.60×, below the peer median of 27.00×, and RSI was 83.10.',f),'judgement')
 assert.equal(checkNote('The P/E of 18.60× was below the peer median of 27.00×, and RSI of 83.10 was above the median of 50.00.',f),'')
})
test('a note that turns a comparison into a risk level is dropped',()=>{
 const f=['The close was 11.41% below the 52-week high of ₹90.00.','RSI momentum was 49.30, above the Power peer median of 45.55 (20 peers).']
 assert.equal(checkNote('Drawdown risk is lower as the close is 11.41% below the 52-week high, and RSI of 49.30 is above the median of 45.55.',f),'judgement')
})

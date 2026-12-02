import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyLedger, type Pick } from '../src/lib/ledger.ts';
import { tradeRows, closedStats } from '../src/lib/view.ts';
const p: Pick = { id: 'paper-A', screen_id:'magic-formula', symbol:'AAA', first_listed_run:'2026-11-25', status:'closed', stop:90, fills:[
  {date:'2026-11-25',side:'buy',qty:100,price:100,charges:[{kind:'brokerage',amount:100}]},
  {date:'2026-11-26',side:'sell',qty:40,price:112,charges:[{kind:'brokerage',amount:8}]},
  {date:'2026-11-27',side:'sell',qty:60,price:95,charges:[{kind:'brokerage',amount:12}]},
], exit_after:null, exit_reason:'time', voided:null };
test('closed rows account for the whole position, recorded historical charges and the final sell only', () => {
  const ledger = { ...emptyLedger(), picks:[p] };
  const rows = tradeRows(ledger, () => { throw Error('closed results are never repriced'); });
  const [r] = rows;
  assert.deepEqual([r.exit,r.exit_px,r.gross,r.gross_pct,r.pnl,r.pct,r.r], ['2026-11-27',95,180,1.8,60,0.6,0.06]);
  assert.equal(closedStats(rows).n, 1);
});
test('a partial or incomplete exit cannot silently appear as a measured closed result', () => {
  const ledger = { ...emptyLedger(), picks:[{ ...p,fills:p.fills.slice(0,2) }] };
  const [r] = tradeRows(ledger, () => null);
  assert.equal(r.pnl,null);
  assert.equal(closedStats([r]).n,0);
});

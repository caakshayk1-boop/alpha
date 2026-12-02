import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { composeWeekly } from '../weekly.js';
import { digestFeeds, compose, SLOTS, dueSlot } from '../briefs.js';

const NOW = Date.parse('2026-11-21T01:00:00Z'); // Sat 09:00 MYT
test('the weekly slot is Saturday 09:00 Malaysia time only', () => {
  assert.equal(dueSlot(NOW).slot.id, 'weekly');
  assert.equal(dueSlot(Date.parse('2026-11-21T04:00:00Z')), null);
  assert.equal(dueSlot(Date.parse('2026-11-14T01:00:00Z')).key, '2026-11-14:weekly');
  assert.equal(dueSlot(Date.parse('2026-11-19T01:00:00Z')), null, 'Thursday 09:00 is not a slot');
  assert.equal(dueSlot(Date.parse('2026-11-22T01:00:00Z')), null, 'Sunday');
});
test('weekly review uses the selected book and consolidate account, never proxy observations', () => {
  const ledger={ledger:JSON.parse(readFileSync(new URL('../../tripwire/ledger/ledger.json',import.meta.url)))};
  const rulebook=JSON.parse(readFileSync(new URL('../../lockedfree/ledger/ledger.json',import.meta.url)));
  const text=composeWeekly({ledger,rulebook,signals:{gate:{date:'2026-12-04',on:false},data_through:'2026-12-04',signals:[],record:{closed:0,wins:0,total_r:0},gate_history:[{d:'2026-12-04',on:false}]}},Date.parse('2026-12-05T01:00:00Z')).text;
  assert.match(text,/Window: 2026-11-28 to 2026-12-05/);
  assert.match(text,/selected in this window · \d+ open · \d+ awaiting/);
  assert.match(text,/equity ₹[\d,.]+ · total P&L ₹/);
  assert.match(text,/No closed positions yet/);
  const bare=composeWeekly({ledger:null,rulebook:null,signals:null},NOW).text;
  assert.equal((bare.match(/n\/a \(/g)||[]).length,3);
});

test('close brief publishes fresh NSE flows in crore and names both Alpha horizons',()=>{
  const st=digestFeeds({
    fiidii:{schema:'tripwire-fiidii/1',source:'NSE provisional',rows:[{date:'2026-11-19',fii:{net:6836.81},dii:{net:-3678.85}}]},
    hubPulse:{built_on:'2026-11-18',breadth:{counted:992,up:430,down:545},sectors_day:[{name:'A',median:2},{name:'B',median:-1}]},
    breadth:{as_of:'2026-11-18',n:916,up:127,mixed:647,down:142},
  },Date.parse('2026-11-19T10:30:00Z'));
  const t=compose(SLOTS[2],st,null,[],NOW).text;
  assert.match(t,/NSE provisional flows \(2026-11-19, ₹ crore\): FII 6,836\.81 · DII -3,678\.85/);
  assert.match(t,/Alpha weekly-return breadth \(2026-11-18\): 430 up, 545 down, 17 flat of 992/);
  assert.match(t,/Alpha large\/mid-cap sector daily medians \(2026-11-18\)/);
  assert.doesNotMatch(t,/916|unit not stated/);
  assert.doesNotMatch(compose(SLOTS[0],st,null,[],NOW).text,/NSE provisional flows/);
});

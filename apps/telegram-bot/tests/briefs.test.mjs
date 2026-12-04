import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { dueSlot, digestFeeds, snapshot, changes, compose, pickCandidates, stampHubPulse, SLOTS } from '../briefs.js';

const at = (iso) => Date.parse(iso);
const [MORNING, OPEN, CLOSE] = SLOTS;

// 2026-11-16 is a Monday; 2026-11-21 a Saturday. Malaysia is UTC+8, so 08:00 MYT is 00:00 UTC.
test('slots fire Mon-Fri at 08:00, 12:00 and 18:30 Malaysia time, with a 60-minute window', () => {
  assert.deepEqual(dueSlot(at('2026-11-16T00:00:00Z')).key, '2026-11-16:morning');
  assert.equal(dueSlot(at('2026-11-16T00:30:00Z')).slot.id, 'morning');
  assert.equal(dueSlot(at('2026-11-16T00:59:00Z')).slot.id, 'morning');
  assert.equal(dueSlot(at('2026-11-16T01:00:00Z')), null, '09:00 MYT: window over');
  assert.equal(dueSlot(at('2026-11-16T04:00:00Z')).slot.id, 'open');
  assert.equal(dueSlot(at('2026-11-16T10:00:00Z')), null, '18:00 MYT is before the 18:30 slot');
  assert.equal(dueSlot(at('2026-11-16T10:30:00Z')).slot.id, 'close');
  assert.equal(dueSlot(at('2026-11-16T11:00:00Z')).slot.id, 'close', '19:00 MYT is the retry tick');
  assert.equal(dueSlot(at('2026-11-16T11:30:00Z')), null);
  assert.equal(dueSlot(at('2026-11-21T00:00:00Z')), null, 'Saturday');
  assert.equal(dueSlot(at('2026-11-22T04:00:00Z')), null, 'Sunday');
});
test('the weekday and date are the Malaysia ones, not UTC', () => {
  // Friday 23:30 UTC is already Saturday 07:30 MYT: no morning brief, and nothing on Sunday morning either.
  assert.equal(dueSlot(at('2026-11-20T23:30:00Z')), null);
  assert.equal(dueSlot(at('2026-11-22T00:00:00Z')), null);
  // Sunday 16:00 UTC is Monday 00:00 MYT: not a slot, but Sunday 00:00 UTC (08:00 MYT Sunday) is also nothing.
  assert.equal(dueSlot(at('2026-11-15T16:00:00Z')), null);
});

const NOW=at('2026-12-02T04:10:00Z');
const CLOSE_NOW=at('2026-12-02T10:30:00Z');
const pulse=(iso)=>({quotes:{NIFTY:{px:25_200,prev:26_000,pt:at(iso)/1000}}});
const feeds=(over={})=>({
  pulse:pulse('2026-12-02T04:00:00Z'),
  indexArchives:{'2026-12-01':{NIFTY:25000},'2026-11-30':{NIFTY:25100}},
  signals:{gate:{date:'2026-12-01',on:true,passed:4,checks:[1,2,3,4]},data_through:'2026-12-01',signals:[{sym:'TCS'}],record:{closed:3,wins:2,total_r:1.5},alertable:false,alert_why:'Alerts off: not significant.'},
  ledger:{ledger:JSON.parse(readFileSync(new URL('../../tripwire/ledger/ledger.json',import.meta.url)))},
  rulebook:JSON.parse(readFileSync(new URL('../../lockedfree/ledger/ledger.json',import.meta.url))),
  hubPulse:{built_on:'2026-12-01',sectors_day:[{name:'IT',median:1.2},{name:'Banks',median:-0.8}],breadth:{up:600,down:300,counted:950}},
  ...over
});

test('digest uses paper books and archive reference, not duplicated aggregates',()=>{
  const st=digestFeeds(feeds(),NOW);
  assert.equal(st.hub.gateOn,true);
  assert.equal(st.hub.fresh,true);
  assert.ok(st.tw.open<=50);
  assert.equal(st.tw.openSyms.length,st.tw.open);
  assert.equal(st.lf.open,feeds().rulebook.picks.filter(x=>x.status==='open').length);
  assert.equal(st.lf.equity,Math.round((feeds().rulebook.config.capital+st.lf.gain)*100)/100);
  assert.equal(st.apex.lead.name,'IT');
  assert.equal(digestFeeds({},NOW).market,null);
});

test('only comparable snapshots report real changes and never false changes from old counts',()=>{
  const prev=snapshot(digestFeeds(feeds(),NOW)),cur=digestFeeds(feeds(),NOW);
  // Sum/positions coverage uses the real file above; the date transition itself is a fixed fixture.
  // The live ledger can already include December 2 (or later) when this test runs.
  prev.tw.lastDay='2026-12-01';
  cur.hub={...cur.hub,gateOn:false,syms:['INFY'],dataThrough:'2026-12-02'};
  cur.tw={...cur.tw,lastDay:'2026-12-02',open:prev.tw.open+1};
  assert.deepEqual(changes(prev,cur).Alpha,['Gate flipped ON → OFF','New signal: INFY','No longer open: TCS','New session data through 2026-12-02']);
  assert.deepEqual(changes(prev,cur).Tripwire,['New ledger day 2026-12-02',`Open paper positions ${prev.tw.open} → ${prev.tw.open+1}`]);
  assert.equal(changes({...prev,schema:1},cur),null);
});

test('first comparable brief and normal quiet lists remain explicit',()=>{
  const st=digestFeeds(feeds(),NOW);
  const first=compose(OPEN,st,null,[],NOW).text,later=compose(OPEN,st,snapshot(st),[],NOW).text;
  assert.match(first,/First comparable brief/);
  assert.match(first,/Gate ON · 1 signal · Nifty \+0\.80%/);
  assert.match(later,/No change: Alpha, Tripwire, Rulebook, Alpha sector data/);
});

test('a pulse built today for the last session is dated by its matching summary as_of, not rejected as future data',()=>{
  const hp={built_on:'2026-12-02',sectors_day:[{name:'IT',median:1.2},{name:'Banks',median:-0.8}],breadth:{up:600,down:300,counted:950}};
  const stamped=stampHubPulse(hp,{as_of:'2026-12-01',built_on:'2026-12-02'});
  assert.equal(stamped.as_of,'2026-12-01');
  // A summary from a different build never re-dates the pulse.
  assert.equal(stampHubPulse(hp,{as_of:'2026-12-01',built_on:'2026-12-03'}),hp);
  assert.equal(stampHubPulse(hp,null),hp);
  assert.equal(stampHubPulse(null,{as_of:'2026-12-01',built_on:'2026-12-02'}),null);
  const st=digestFeeds(feeds({hubPulse:stamped}),NOW);
  assert.equal(st.apex.lead.name,'IT');
  assert.equal(st.apex.builtOn,'2026-12-01');
  // The same pulse unstamped (built_on is the build day, after the last session) stays unusable.
  assert.equal(digestFeeds(feeds({hubPulse:hp}),NOW).apex,null);
});

test('a missing prior close degrades to one shared note; the daily-bar fallback restores the change',()=>{
  const now=at('2026-12-02T00:05:00Z');
  const pt=at('2026-12-01T10:00:00Z')/1000;
  const p={quotes:{NIFTY:{px:25000,pt},BANKNIFTY:{px:52000,pt},VIX:{px:14,pt}}};
  const bare=compose(MORNING,digestFeeds(feeds({pulse:p,indexArchives:{}}),now),null,[],now).text;
  assert.doesNotMatch(bare,/prior close unavailable/);
  assert.equal((bare.match(/Day change unavailable/g)||[]).length,1);
  const withDaily=compose(MORNING,digestFeeds(feeds({pulse:p,indexArchives:{},indexDaily:{'2026-11-30':{NIFTY:25100,BANKNIFTY:52000,VIX:14}}}),now),null,[],now).text;
  assert.match(withDaily,/Nifty: 25,000 · -0\.40% · delayed print/);
  assert.doesNotMatch(withDaily,/Day change unavailable/);
});

test('one unavailable source does not hide surviving sections',()=>{
  const st=digestFeeds(feeds({ledger:null,hubPulse:null}),NOW);
  const t=compose(CLOSE,st,snapshot(st),[],NOW).text;
  assert.match(t,/Source unavailable: Tripwire, Alpha sector data/);
  assert.match(t,/Nifty: 25,000/);
  assert.match(t,/Tripwire selected paper book: unavailable/);
});

test('previous-session ticks do not become current and a quiet market open is brief',()=>{
  const st=digestFeeds(feeds({pulse:pulse('2026-12-01T10:00:00Z')}),NOW);
  assert.match(compose(OPEN,st,null,[],NOW).text,/No trading data for 2026-12-02/);
  assert.match(compose(OPEN,st,snapshot(st),[],NOW).text,/No changes since the last brief/);
  assert.match(compose(CLOSE,digestFeeds(feeds(),CLOSE_NOW),null,[],CLOSE_NOW).text,/No closing data for 2026-12-02/);
});

test('morning prints the dated close and why current gate alerts are off',()=>{
  const now=at('2026-12-02T00:05:00Z'), st=digestFeeds(feeds(),now);
  const t=compose(MORNING,st,null,[],now).text;
  assert.match(t,/Market close check · 2026-12-01 IST/);
  assert.match(t,/Hub alerts are off\. Not significant/);
});

const ev = (id, sig, sym, extra = {}) => ({ eventClusterId: id, headline: `Story ${id} <b>`, significance: sig, publishedAt: '2026-12-02T02:00:00Z', canonicalUrl: `https://n.example/${id}`, sourceTitle: 'Src', entities: sym ? [{ sym }] : [], ...extra });

test('news: your signal stocks get a boost, one company fills at most two slots', () => {
  const st = digestFeeds(feeds(), NOW);
  st.tw.openSyms = ['INFY','GCSL'];
  const events = [ev('a', 0.9, 'ZZZ'), ev('b', 0.85, 'ZZZ'), ev('c', 0.8, 'ZZZ'), ev('d', 0.7, 'TCS'), ev('e', 0.6, 'GCSL'), ev('f', 0.5, null)];
  const c = pickCandidates(events, NOW, st);
  assert.deepEqual(c.map((x) => x.eventClusterId), ['d', 'a', 'b', 'e', 'f'], 'TCS (in your signals) jumps ahead; c dropped: third story about ZZZ');
  assert.equal(c.find((x) => x.eventClusterId === 'd').mine, true);
  assert.equal(c.find((x) => x.eventClusterId === 'a').mine, false);
});

test('news text is escaped, links only if short and http(s), and the message stays under the limit', () => {
  const st = digestFeeds(feeds(), NOW);
  const items = pickCandidates([ev('a', 1, 'TCS'), ev('b', 0.9, null, { canonicalUrl: 'javascript:alert(1)' }), ev('c', 0.8, null, { canonicalUrl: 'https://x.example/' + 'q'.repeat(400) })], NOW, st);
  const t = compose(OPEN, st, null, items, NOW).text;
  assert.match(t, /1\. ★ <a href="https:\/\/n\.example\/a">Story a &lt;b&gt;<\/a>/);
  assert.doesNotMatch(t, /javascript:/);
  assert.doesNotMatch(t, /qqqq/);
  const many = Array.from({ length: 5 }, (_, i) => ev('n' + i, 1, null, { headline: 'H'.repeat(900), canonicalUrl: 'https://x.example/' + i }));
  const big = compose(CLOSE, st, snapshot(st), many, NOW);
  assert.ok(big.text.length <= 3800, `length ${big.text.length}`);
  assert.ok(big.shown.length < 5, 'trailing stories dropped, never a cut tag');
  assert.equal((big.text.match(/<a /g) || []).length, (big.text.match(/<\/a>/g) || []).length);
});

test('every brief carries the three active site buttons', () => {
  const st = digestFeeds(feeds(), NOW);
  const { buttons } = compose(OPEN, st, null, [], NOW);
  assert.deepEqual(buttons.map((b) => b[0]), ['Tripwire', 'Alpha', 'Rulebook']);
  assert.ok(buttons.every((b) => /^https:\/\/[a-z]+\.askakshay\.com$/.test(b[1])));
});

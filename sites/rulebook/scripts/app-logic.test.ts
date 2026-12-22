import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveMove, track, flag, feed, rs, tone, daysTo, entryMark, markLabel, estimatedOpenMove, type Entry, type RbData, type QuoteState } from '../src/app/logic.ts';

const ent = (o: Partial<Entry> = {}): Entry => ({ id: 'e1', sym: 'TCS', screen: 'piotroski', entry: '2026-11-20', entryPx: 100, qty: 10, invested: 1000, last: 110, markDay: '2026-12-04', lastFillDay: '2026-11-20', stop: 90, target: 130, exitBy: '2026-12-20', pnl: 95, pct: 9.5, href: null, isNew: false, ...o });
const data = (o: Partial<RbData> = {}): RbData => ({ asOf: '2026-12-04', capital: 100000, account: { equity: null, exact: false, cash: null, shares: null, sinceStart: null, bench: null, bookedNet: null, openNet: null }, curve: [], screens: [], open: [], waiting: [], closed: [], stats: { n: 0, wins: 0, best: null, worst: null, avgHold: null }, ...o });

test('the live move is shares times the price change, and % on the entry', () => {
  assert.deepEqual(liveMove(ent(), 112), { rs: 120, pct: 12 });
  assert.deepEqual(liveMove(ent(), 95), { rs: -50, pct: -5 });
  assert.equal(liveMove(ent({ entryPx: null }), 112), null);
  assert.equal(liveMove(ent(), null), null);
  assert.equal(liveMove(ent(), NaN), null);
  assert.equal(liveMove(ent(), 0), null);
});

test('the bar runs from the stop to the target, clamped', () => {
  assert.equal(track(ent(), 90), 0);
  assert.equal(track(ent(), 110), 0.5);
  assert.equal(track(ent(), 200), 1);
  assert.equal(track(ent(), 50), 0);
  assert.equal(track(ent({ target: null }), 110), null);
  assert.equal(track(ent({ target: 80 }), 110), null);
});

test('flags: at or below the stop, within 5% above it, then the one-month limit within 7 days', () => {
  assert.equal(flag(ent(), 90, '2026-12-04'), 'below-stop');
  assert.equal(flag(ent(), 94, '2026-12-04'), 'near-stop'); // (94-90)/94 = 4.3%
  assert.equal(flag(ent(), 95, '2026-12-04'), null); // (95-90)/95 = 5.3%
  assert.equal(flag(ent({ last: 93 }), undefined, '2026-12-04'), 'near-stop'); // falls back to the ledger close
  assert.equal(flag(ent({ exitBy: '2026-12-10' }), 120, '2026-12-04'), 'due');
  assert.equal(flag(ent({ exitBy: '2026-12-12' }), 120, '2026-12-04'), null);
  assert.equal(flag(ent({ exitBy: '2026-12-01' }), 120, '2026-12-04'), null);
});

test('the feed ranks alerts first and words the clock honestly', () => {
  const d = data({ open: [ent({ id: 'a', sym: 'AAA', exitBy: '2026-12-05' }), ent({ id: 'b', sym: 'BBB' }), ent({ id: 'c', sym: 'CCC', isNew: true })], waiting: [{ sym: 'DDD', screen: 'magic-formula' }], closed: [{ sym: 'EEE', screen: 'piotroski', exit: '2026-12-04', pnl: -250, pct: -2.5, reason: 'Stop', href: null }, { sym: 'OLD', screen: 'piotroski', exit: '2026-11-01', pnl: 10, pct: 1, reason: 'Target', href: null }] });
  const f = feed(d, { b: { source: 'delayed', px: 92, t: 1796629200, phase: 'continuous' } });
  assert.deepEqual(f.map((c) => c.sym), ['BBB', 'AAA', 'EEE', 'CCC', 'DDD']);
  assert.match(f[0].title, /2\.2% above its stop$/);
  assert.equal(f[0].flag, 'near-stop');
  assert.match(f[0].detail, /Delayed quote.*Yahoo Finance, unofficial/);
  assert.equal(f[1].title, 'AAA must be out by 5 Dec 2026'); // a date, so the card stays true after the ledger day
  assert.match(f[1].detail, /1 day after the 4 Dec 2026 ledger close$/);
  assert.equal(f[2].title, 'EEE closed · −₹250');
  assert.ok(!f.some((c) => c.sym === 'OLD'));
  assert.ok(!f[0].title.includes('last close'));
});

test('rupees, tone and days', () => {
  assert.equal(rs(123456), '₹1,23,456');
  assert.equal(rs(-500, true), '−₹500');
  assert.equal(rs(500, true), '+₹500');
  assert.equal(rs(null), '—');
  assert.equal(tone(1), 'up'); assert.equal(tone(-1), 'down'); assert.equal(tone(0), 'flat'); assert.equal(tone(null), 'flat');
  assert.equal(daysTo('2026-12-04', '2026-12-11'), 7);
  assert.equal(daysTo(null, '2026-12-11'), null);
});

test('ledger dates read as people say them', async () => {
  const { dmy } = await import('../src/app/logic.ts');
  assert.equal(dmy('2026-11-17'), '17 Nov 2026');
  assert.equal(dmy(null), '—');
});

const seconds = (s: string) => Date.parse(s) / 1e3;
const print = (px: number, iso: string, phase = 'closed', markSession = '2026-12-10'): QuoteState => ({
  phase, session: markSession, markSession, quotes: new Map([['CHENNPETRO', { px, t: seconds(iso) }]]),
});
const chenn = ent({ sym: 'CHENNPETRO', markDay: '2026-12-09', last: 1235.2, stop: 1197.57, entryPx: 1408.9, qty: 234 });
const after = Date.parse('2026-12-10T11:00:00Z');

test('CHENNPETRO crossing after the published close stays a dated price warning, never an exit', () => {
  const d = data({ asOf: '2026-12-09', open: [chenn] });
  const close = feed(d, {});
  assert.deepEqual(close.map(({ flag, title }) => [flag, title]), [['near-stop', 'CHENNPETRO is 3.0% above its stop']]);
  assert.match(close[0].detail, /Published ledger mark · 9 Dec 2026/);
  const mark = entryMark(chenn, print(1197, '2026-12-10T10:08:00Z'), after);
  assert.match(markLabel(mark), /Delayed last trade · 10 Dec 2026, 15:38 IST/);
  const warning = feed(d, { e1: mark });
  assert.equal(warning[0].flag, 'below-stop');
  assert.equal(warning[0].title, 'CHENNPETRO is at or below its stop');
  assert.match(warning[0].detail, /10 Dec 2026.*no exit recorded/);
  assert.equal(d.closed.length, 0);
});

test('a quote must beat the dated ledger mark and share the table session gates', () => {
  const close = { source: 'ledger', px: 1235.2, day: '2026-12-09' };
  const late = print(1197, '2026-12-10T10:08:00Z');
  assert.deepEqual(entryMark(chenn, null, after), close);
  assert.deepEqual(entryMark(chenn, print(1197, '2026-12-09T10:08:00Z'), after), close);
  assert.deepEqual(entryMark(chenn, print(1197, '2026-12-10T05:15:00Z'), after), close, 'morning print is not the last trade');
  assert.deepEqual(entryMark(chenn, print(750, '2026-12-10T10:08:00Z'), after), close, 'outlying price is withheld');
  assert.deepEqual(entryMark(chenn, { ...late, phase: 'auction' }, after), close);
  assert.deepEqual(entryMark(chenn, late, Date.parse('2026-12-10T10:07:00Z')), close, 'future quote ignored');
  assert.deepEqual(entryMark(chenn, print(1197, '2026-12-10T05:15:00Z', 'continuous'), Date.parse('2026-12-10T06:00:00Z')), close, 'old print during continuous session is stale');
  assert.deepEqual(entryMark({ ...chenn, markDay: '2026-12-10' }, late, after), { ...close, day: '2026-12-10' });
  assert.deepEqual(entryMark({ ...chenn, lastFillDay: '2026-12-10' }, late, after), close);
});

test('later full-book estimate never mixes partial quotes with ledger values', () => {
  const other = ent({ id: 'second', sym: 'OTHER' });
  const mark = entryMark(chenn, print(1197, '2026-12-10T10:08:00Z'), after);
  let stat = estimatedOpenMove([chenn, other], { e1: mark });
  assert.equal(stat.value, null);
  assert.equal(stat.sinceClose, null, 'partial coverage withholds the since-close move too');
  assert.equal(stat.covered, 1);
  assert.equal(stat.total, 2);
  stat = estimatedOpenMove([chenn], { e1: mark });
  assert.equal(stat.value, -49584.60);
  assert.equal(stat.sinceClose, Math.round(chenn.qty! * (1197 - chenn.last!) * 100) / 100, 'the move since the ledger mark');
  assert.match(stat.stamp!, /10 Dec 2026/);
});

import { markedPortfolio } from '../src/app/logic.ts';
test('a complete estimate moves equity and open P&L by the same amount, without changing the ledger',()=>{
 const book=data({open:[ent(),ent({id:'e2',qty:5})]});
 book.account.equity=101000;
 book.account.openNet=95;
 const m={source:'delayed' as const,t:1796205488,phase:'continuous',px:111.12};
 assert.equal(markedPortfolio(book,{e1:m}).equity,null);
 const estimate=markedPortfolio(book,{e1:m,e2:m});
 assert.equal(estimate.equity,101016.8);
 assert.equal(estimate.openNet,111.8);
 assert.equal(book.account.equity,101000);
 book.open[1].last=null;
 assert.equal(markedPortfolio(book,{e1:m,e2:m}).equity,null);
});

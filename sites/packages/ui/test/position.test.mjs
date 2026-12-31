import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderPositions, positionHtml, positionLayers, positionStory, readPositions } from '../src/position.ts';
import { renderStatic } from '../src/power-chart.ts';

const open = { id: 'o', book: 'Tripwire', rule: 'Momentum', state: 'open', signal: '2026-12-03', signalPx: 100, entry: { day: '2026-12-04', px: 102 }, stop: 95, targets: [{ px: 110, hit: null }, { px: 120, hit: null }], left: 7, mark: { px: 104, day: '2026-12-22' }, qty: 10, put: 1020, why: [['Trend', 'Rising']], href: '/book/X/' };
const closed = { id: 'c', book: 'Rulebook', rule: 'Quality', state: 'closed', signal: '2026-10-01', entry: { day: '2026-10-01', px: 90 }, exit: { day: '2026-11-02', px: 99, why: 'One month is up' }, result: { pct: 9.8, r: 0.5, money: 12345 }, why: [], href: 'https://lockedfree.askakshay.com/call/x/' };
const missed = { id: 'm', book: 'Tripwire', rule: 'Short-Term', state: 'missed', signal: '2026-12-22', note: 'The sector is full.', why: [], href: '/book/X/' };
const at = (iso) => Date.parse(`${iso}T06:00:00Z`) / 1000;

test('an open position comes first, then the latest closed one, then one that was not bought', () => {
  assert.deepEqual(orderPositions([missed, closed, open]).map((p) => p.id), ['o', 'c', 'm']);
  assert.deepEqual(orderPositions([open, closed], 'c').map((p) => p.id), ['c', 'o']);
});
test('the chart gets the lines of the position shown first, and every fill', () => {
  const { levels, markers } = positionLayers([closed, open, missed]);
  assert.deepEqual(levels.map((l) => [l.label, l.value]), [['Entry', 102], ['Stop', 95], ['Target 1', 110], ['Target 2', 120]]);
  assert.deepEqual(markers.map((m) => [m.date, m.tone]), [['2026-10-01', 'entry'], ['2026-11-02', 'exit'], ['2026-12-04', 'entry']]);
  assert.deepEqual(positionLayers([closed]).levels.map((l) => l.label), ['Entry', 'Exit']);
  assert.deepEqual(positionLayers([missed]), { levels: [], markers: [], levelsLabel: 'Entry, stop and targets' });
  assert.equal(positionLayers([closed]).levelsLabel, 'Entry and exit', 'a closed trade has no stop or target left'); assert.match(positionLayers([open]).levelsLabel, /^Entry, stop and targets?$/);
  const half = { ...open, stop: 102, targets: [{ px: 110, hit: '2026-12-15' }, { px: 120, hit: null }] };
  assert.deepEqual(positionLayers([half]).levels.map((l) => l.label), ['Entry', 'Target 2'], 'a target already reached is a fill, and a stop at the entry price is one line');
});
test('the summary says what triggered it, the entry, the exit and the result in words', () => {
  assert.equal(positionStory(open), 'The Momentum rule picked this share at the 3 Dec 2026 close. The paper book bought it on 4 Dec 2026 at ₹102.00.');
  assert.match(positionStory(closed), /bought it that day at ₹90\.00\. It was sold on 2 Nov 2026 at ₹99\.00: one month is up\.$/);
  assert.match(positionStory({ ...closed, targets: [{ px: 95, hit: '2026-10-20' }] }), /Half was sold at the first target on 20 Oct 2026 at ₹95\.00, and the rest was sold on 2 Nov/);
  assert.match(positionStory(missed), /but the paper book did not buy it: the sector is full\.$/);
  const html = positionHtml([open, closed]);
  for (const word of ['Trigger', 'Entry', 'Exit', 'Stop', 'Target 1', '7 sessions left', 'What triggered it', '+1.96%', 'at the 22 Dec 2026 close', '1 other entry']) assert.ok(html.includes(word), word);
  assert.doesNotMatch(html, /style="/, 'the sites\' security policy forbids inline styles');
});
test('the result follows a later trade, and never a price on another share count', () => {
  assert.match(positionHtml([open], { live: { px: 112.2, t: at('2026-12-23') } }), /\+10\.00%[^]*₹112\.20 now/);
  assert.match(positionHtml([open], { live: { px: 51, t: at('2026-12-23') } }), /₹104\.00 at the 22 Dec 2026 close/, 'half the price is a split, not a loss');
  assert.match(positionHtml([open], { live: { px: 105, t: at('2026-12-21') } }), /₹104\.00 at the 22 Dec/, 'an older trade does not replace the ledger');
});
test('a share in no book says so, and a book that did not answer is never read as empty', () => {
  assert.match(positionHtml([]), /No paper position in this share, now or before, in Tripwire or Rulebook\./);
  const lost = positionHtml([], {}, ['Rulebook']); assert.match(lost, /in Tripwire\./); assert.match(lost, /Rulebook did not answer/);
  assert.doesNotMatch(positionHtml([], {}, ['Rulebook'], ['Rulebook']), /No paper position/);
});
test('rows from the network are checked and written as text', () => {
  assert.equal(readPositions({}), null); assert.deepEqual(readPositions({ positions: [open, { ...open, entry: null }, { ...open, state: 'constructor' }, null, { ...closed, exit: null }] }).map((p) => p.id), ['o']);
  const html = positionHtml([{ ...open, rule: '<img src=x>', href: 'javascript:alert(1)' }]); assert.doesNotMatch(html, /<img|javascript:/);
  assert.doesNotMatch(positionHtml([open], { noLink: true }), /<a /);
});
test('one session names an entry, stop and next target that lie off its scale, and draws those that lie near it', () => {
  const t = Array.from({ length: 60 }, (_, i) => at('2026-12-23') + i * 300), c = t.map((_, i) => 100 + (i % 10) / 5);
  const html = renderStatic({ name: 'X', range: '1D', data: { day: { t, c, prev: 100 } }, defaultLayers: ['levels'], levels: [{ value: 102.5, label: 'Entry', tone: 'entry' }, { value: 80, label: 'Stop', tone: 'stop' }, { value: 130, label: 'Target 1', tone: 'target' }, { value: 160, label: 'Target 2', tone: 'target' }] });
  assert.match(html, /Stop 80[^<]*↓ · Target 1 130[^<]*↑</); assert.doesNotMatch(html, /Target 2 160/); assert.equal((html.match(/class="pc-level /g) ?? []).length, 1);
});

test('a waiting entry reads by the clock: before the open it waits, after 09:15 IST its entry was decided and only the record is to come (28 Dec 2026)', () => {
  const wait = { id: 'w', book: 'Tripwire', rule: 'Momentum', state: 'waiting', signal: '2026-12-24', signalPx: 1576.6, enterOn: '2026-12-28', entryRule: 'skipped if it opens more than 2% above the signal close', why: [], href: '/book/W/' };
  const before = Date.parse('2026-12-28T03:30:00Z'), after = Date.parse('2026-12-28T08:40:00Z');
  assert.match(positionStory(wait, before), /buys at the 28 Dec 2026 open \(skipped if it opens more than 2%/);
  const a = positionHtml([wait], { now: before, noLink: true });
  assert.match(a, /Waiting to enter/); assert.match(a, /not bought yet/); assert.match(a, /28 Dec open/);
  assert.match(positionStory(wait, after), /entry was decided at the 28 Dec 2026 open/);
  const b = positionHtml([wait], { now: after, noLink: true });
  assert.match(b, /Entry being recorded/); assert.match(b, /price recorded after the close/); assert.doesNotMatch(b, /not bought yet|Waiting to enter/);
});

test('the open-trade strip names each book that holds or is about to buy the share, and is empty otherwise (31 Dec 2026)', async () => {
  const { openTradesHtml } = await import('../src/position.ts');
  const tw = { id: 't', book: 'Tripwire', rule: 'Momentum', state: 'open', signal: '2026-12-23', entry: { day: '2026-12-24', px: 100 }, stop: 92, targets: [{ px: 120 }], mark: { px: 107.5, day: '2026-12-30' }, why: [], href: '/book/X/' };
  const rb = { id: 'r', book: 'Rulebook', rule: 'Quality + Momentum', state: 'waiting', signal: '2026-12-26', enterOn: '2026-12-29', why: [], href: '/name/x/' };
  const done = { ...tw, id: 'c', state: 'closed', exit: { day: '2026-12-30', px: 110, why: 'Time' } };
  const h = openTradesHtml([done, rb, tw], { now: Date.parse('2026-12-28T10:00:00Z') });
  assert.match(h, /Open trade in Tripwire<\/b> · Momentum rule/); assert.match(h, /bought 24 Dec at ₹100\.00 · stop ₹92\.00 · target ₹120\.00/); assert.match(h, /\+7\.5%/);
  assert.match(h, /Rulebook buys next<\/b> · Quality \+ Momentum screen<small>at the 29 Dec open/);
  assert.ok(h.indexOf('Tripwire') < h.indexOf('Rulebook'), 'open before waiting'); assert.doesNotMatch(h, /data-state="closed"/);
  assert.equal(openTradesHtml([done]), ''); assert.equal(openTradesHtml([]), '');
});

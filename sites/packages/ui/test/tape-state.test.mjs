import test from 'node:test';
import assert from 'node:assert/strict';
import { tapeState, sessionPhase, PRE_OPEN_MIN, TAPE_STALE_MS } from '../src/tape-state.mjs';

/* The five clock scenarios of AK's instruction (6 Dec 2026), on the family's real calendar:
   Fri 4 Dec 2026 was a session; Sat 5 / Sun 6 were not; the closing auction exists only
   from Mon 7 Dec 2026. All times IST via the Z conversions noted per case. */

test('(a) Sunday, market closed: the tape says Closed with the session date, never Delayed', () => {
  const now = new Date('2026-12-06T04:30:00Z'); // Sun 6 Dec, 10:00 IST
  const s = tapeState({ stamp: '2026-12-04T10:00:00Z' }, now); // Fri 4 Dec, 15:30 IST
  assert.equal(s.phase, 'closed');
  assert.equal(s.stale, false);
  assert.equal(s.word, 'Closed');
  assert.equal(s.label, 'Closed · Fri 4 Dec close');
  assert.match(s.sentence, /^Market closed\. Showing the published close of 4 Dec 2026/);
  // No stamp at all: the calendar alone still names the close the tape is showing.
  assert.equal(tapeState({}, now).label, 'Closed · Fri 4 Dec close');
  assert.equal(sessionPhase(now), 'closed');
});

test('(b) market open with a fresh feed: the state is Open with the feed\u2019s own time', () => {
  const now = new Date('2026-12-09T05:30:00Z'); // Wed 9 Dec, 11:00 IST
  const s = tapeState({ stamp: '2026-12-09T05:28:00Z' }, now); // 10:58 IST, two minutes old
  assert.equal(s.phase, 'open');
  assert.equal(s.stale, false);
  assert.equal(s.word, 'Open');
  assert.equal(s.label, 'Open · 10:58 IST');
  assert.match(s.sentence, /^Market open\./);
  assert.ok(!s.label.includes('Delayed') && !s.sentence.includes('Delayed'));
});

test('(c) market open with a genuinely stale feed: Delayed appears, only here', () => {
  const now = new Date('2026-12-09T05:30:00Z'); // Wed 9 Dec, 11:00 IST
  // The feed still carries Tuesday's close mid-session: an earlier session's stamp.
  const dead = tapeState({ stamp: '2026-12-08T10:00:00Z' }, now); // Tue 8 Dec, 15:30 IST
  assert.equal(dead.phase, 'open');
  assert.equal(dead.stale, true);
  assert.equal(dead.word, 'Delayed');
  assert.equal(dead.label, 'Delayed · Tue 8 Dec close');
  assert.match(dead.sentence, /has not updated since 8 Dec 2026, 15:30 IST/);
  // Same session, but silent past the stale window: Delayed with the stamp's time.
  const silent = tapeState({ stamp: '2026-12-09T04:30:00Z' }, now); // 10:00 IST, 60 min old
  assert.equal(silent.stale, true);
  assert.equal(silent.label, 'Delayed · 10:00 IST');
  // Just inside the window it is still a live session's feed, not a stale one.
  const edge = tapeState({ stamp: new Date(+now - TAPE_STALE_MS + 60_000) }, now);
  assert.equal(edge.stale, false);
  assert.equal(edge.word, 'Open');
});

test('(d) pre-open names itself, with the open time, over the previous close', () => {
  const now = new Date('2026-12-09T03:35:00Z'); // Wed 9 Dec, 09:05 IST
  const s = tapeState({ stamp: '2026-12-08T10:00:00Z' }, now);
  assert.equal(s.phase, 'pre-open');
  assert.equal(s.stale, false);
  assert.equal(s.word, 'Pre-open');
  assert.equal(s.label, 'Pre-open · opens 09:15 IST');
  assert.match(s.sentence, /published close of 8 Dec 2026/);
  // The phase boundaries: 09:00 opens the pre-open, 09:15 the session.
  assert.equal(sessionPhase(new Date('2026-12-09T03:29:00Z')), 'closed'); // 08:59 IST
  assert.equal(sessionPhase(new Date('2026-12-09T03:30:00Z')), 'pre-open'); // 09:00 IST
  assert.equal(sessionPhase(new Date('2026-12-09T03:45:00Z')), 'open'); // 09:15 IST
  assert.equal(PRE_OPEN_MIN, 540);
});

test('(e) the closing auction: a phase from Mon 7 Dec 2026, absent the Friday before', () => {
  const mon = new Date('2026-12-07T10:05:00Z'); // Mon 7 Dec, 15:35 IST
  const s = tapeState({ stamp: '2026-12-07T10:04:00Z' }, mon); // 15:34 IST
  assert.equal(s.phase, 'closing-auction');
  assert.equal(s.stale, false);
  assert.equal(s.word, 'Closing auction');
  assert.equal(s.label, 'Closing auction · 15:34 IST');
  // Its boundaries on the day it starts: 15:30 in, matching 15:40 to 15:45.
  assert.equal(sessionPhase(new Date('2026-12-07T10:00:00Z')), 'closing-auction'); // 15:30 IST
  assert.equal(sessionPhase(new Date('2026-12-07T10:10:00Z')), 'closing-auction'); // 15:40 IST
  assert.equal(sessionPhase(new Date('2026-12-07T10:14:59Z')), 'closing-auction');
  assert.equal(sessionPhase(new Date('2026-12-07T10:15:00Z')), 'closed'); // 15:45 IST
  // The same clock time on Fri 4 Dec — before the auction existed — is simply closed,
  // and a stale feed in the auction window is Delayed like any in-session staleness.
  const fri = tapeState({ stamp: '2026-12-04T09:59:00Z' }, new Date('2026-12-04T10:05:00Z'));
  assert.equal(fri.phase, 'closed');
  assert.equal(fri.label, 'Closed · Fri 4 Dec close');
  const staleAuction = tapeState({ stamp: '2026-12-04T10:00:00Z' }, mon);
  assert.equal(staleAuction.phase, 'closing-auction');
  assert.equal(staleAuction.word, 'Delayed');
});

test('a weekend-dated stamp belongs to the last real session, not to the weekend', () => {
  // The tape mixes calendars: on Sunday its newest stamp can be a Sunday FX print or a Saturday
  // commodity print. The close it is showing is still Friday's NSE close, and the label says so.
  const now = new Date('2026-12-06T04:30:00Z'); // Sun 6 Dec, 10:00 IST
  assert.equal(tapeState({ stamp: '2026-12-06T02:30:00Z' }, now).label, 'Closed · Fri 4 Dec close'); // Sun 08:00 IST FX print
  assert.equal(tapeState({ stamp: '2026-12-05T10:00:00Z' }, now).label, 'Closed · Fri 4 Dec close'); // Sat 15:30 IST
  assert.equal(tapeState({ stamp: '2026-12-06T02:30:00Z' }, now).sessionDay, '2026-12-04');
});

test('a holiday and the small hours read Closed on the last finished session', () => {
  const xmas = tapeState({}, new Date('2026-12-25T05:30:00Z')); // Fri 25 Dec (NSE holiday), 11:00 IST
  assert.equal(xmas.phase, 'closed');
  assert.equal(xmas.label, 'Closed · Thu 24 Dec close');
  const smallHours = tapeState({ stamp: '2026-12-08T10:00:00Z' }, new Date('2026-12-08T20:00:00Z')); // Wed 01:30 IST
  assert.equal(smallHours.phase, 'closed');
  assert.equal(smallHours.label, 'Closed · Tue 8 Dec close');
});

test('a future or unreadable stamp makes no freshness claim', () => {
  const now = new Date('2026-12-09T05:30:00Z'); // Wed, 11:00 IST, market open
  for (const stamp of ['2026-12-09T06:30:00Z', 'not a date', null, undefined, 0]) {
    const s = tapeState({ stamp }, now);
    assert.equal(s.stampMs, null);
    assert.equal(s.stale, false);
    assert.equal(s.label, 'Open');
  }
});

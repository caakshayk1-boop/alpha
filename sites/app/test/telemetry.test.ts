/* Private counts: a page view or an error, nothing that identifies the person or carries what they wrote. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeOf, viewEvent, errorEvent, allowed, ROUTES, parseEvent } from '../src/lib/telemetry.ts';

test('a path becomes a known screen, never the raw address', () => {
  assert.equal(routeOf('/decide/lock/?sym=INFY&src=board'), '/decide/lock/');
  assert.equal(routeOf('/prove/books/tripwire/'), '/prove/books/tripwire/');
  assert.equal(routeOf('/decide/lock'), '/decide/lock/');
  assert.equal(routeOf('/some/odd/path/with-a-name/'), 'other');
  assert.ok(ROUTES.includes('/'));
});
test('a view carries the screen and the build, and nothing else', () => {
  assert.deepEqual(viewEvent('/see/board/?x=1', 'b1'), { t: 'view', r: '/see/board/', b: 'b1' });
});
test('an error message loses numbers, addresses, emails and anything long', () => {
  const e = errorEvent('/prove/ledger/', 'b1', 'Failed at https://x.example/a?token=abc for me@mail.com in ledger 123456 '.repeat(5));
  assert.equal(e.t, 'error');
  assert.equal(e.r, '/prove/ledger/');
  assert.ok(e.m!.length <= 160);
  assert.ok(!/https?:|@|\d{3,}/.test(e.m!), e.m);
});
test('nothing is sent when the flag is off or the browser asks not to be tracked', () => {
  assert.equal(allowed({ flag: false, dnt: null, gpc: false }), false);
  assert.equal(allowed({ flag: true, dnt: '1', gpc: false }), false);
  assert.equal(allowed({ flag: true, dnt: null, gpc: true }), false);
  assert.equal(allowed({ flag: true, dnt: null, gpc: false }), true);
});
test('the receiver takes only the two known shapes', () => {
  assert.deepEqual(parseEvent('{"t":"view","r":"/","b":"b1"}'), { t: 'view', r: '/', b: 'b1' });
  assert.equal(parseEvent('{"t":"view","r":"/","b":"b1","email":"x"}'), null);
  assert.equal(parseEvent('{"t":"view","r":"/evil/","b":"b1"}'), null);
  assert.equal(parseEvent('{"t":"click","r":"/","b":"b1"}'), null);
  assert.equal(parseEvent('not json'), null);
  assert.equal(parseEvent(JSON.stringify({ t: 'error', r: '/', b: 'b1', m: 'x'.repeat(400) })), null);
  assert.equal(parseEvent('x'.repeat(2000)), null);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formingSession } from '../src/lib/calendar.ts';

const at = (iso: string) => Date.parse(iso);
test('a session day before 16:30 IST is still forming; after it, or on a holiday or weekend, nothing is', () => {
  assert.equal(formingSession(at('2026-12-01T08:47:00Z')), '2026-12-01', '14:17 IST on a Tuesday session: forming (the 1 Dec run)');
  assert.equal(formingSession(at('2026-12-01T03:45:00Z')), '2026-12-01', '09:15 IST, before the open: today has no settled bar either');
  assert.equal(formingSession(at('2026-12-01T11:00:00Z')), null, '16:30 IST: settled');
  assert.equal(formingSession(at('2026-12-01T11:30:00Z')), null, '17:00 IST, the scheduled run: settled');
  assert.equal(formingSession(at('2026-11-29T08:00:00Z')), null, 'a Sunday is not a session');
  assert.equal(formingSession(at('2026-11-30T20:00:00Z')), '2026-12-01', '01:30 IST on 1 Dec belongs to 1 Dec, which has not traded yet');
});

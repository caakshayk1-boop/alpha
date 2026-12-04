import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapshotOf, diffSnapshot, reviewRead, reviewSentence, rowFromLite } from '../src/lib/desk/review.ts';
import type { Row } from '../src/lib/desk/types.ts';

/* The "since your last review" machinery (RULES pack, Alpha fix 2): snapshots are compared only with
   snapshots — no baseline, no claim. These tests pin the honesty rules the Desk's lead module renders. */
const row = (extra: Record<string, unknown> = {}): Row => ({
  sym: 'TCS', name: 'TCS', last_date: '2026-12-03', price: 3100, q: 80, g: 55, v: 40, tech: 61,
  risk: { level: 'LOW' }, next_earnings: '2027-01-10', vet: { s: 'pass' }, ...extra,
}) as unknown as Row;
const day = (iso: string) => iso;

test('a snapshot records exactly the published figures, rounded as the page shows them', () => {
  const s = snapshotOf(row(), '2026-12-03T10:00:00.000Z');
  assert.deepEqual(s, { v: 1, at: '2026-12-03T10:00:00.000Z', data: '2026-12-03', price: 3100, q: 80, g: 55, val: 40, tech: 61, risk: 'LOW', next: '2027-01-10', elig: 'pass' });
});

test('the lite adapter builds the same snapshot as the full row', () => {
  const viaLite = snapshotOf(rowFromLite({ last_date: '2026-12-03', price: 3100, q: 80, g: 55, v: 40, tech: 61, riskLevel: 'LOW', vetStatus: 'pass', next: '2027-01-10' }), '2026-12-03T10:00:00.000Z');
  assert.deepEqual(viaLite, snapshotOf(row(), '2026-12-03T10:00:00.000Z'));
  const missing = snapshotOf(rowFromLite({ last_date: null, price: null, q: null, g: null, v: null, tech: null, riskLevel: null, vetStatus: null, next: null }), '2026-12-03T10:00:00.000Z');
  assert.deepEqual(missing, { v: 1, at: '2026-12-03T10:00:00.000Z', data: null, price: null, q: null, g: null, val: null, tech: null, risk: null, next: null, elig: null });
});

test('score moves under 5 points are noise; a price move always speaks', () => {
  const s = snapshotOf(row(), '2026-12-01T10:00:00.000Z');
  assert.deepEqual(diffSnapshot(s, row({ q: 84, price: 3100 })), []);
  const changes = diffSnapshot(s, row({ q: 86, price: 3410 }));
  assert.deepEqual(changes.map((c) => c.field), ['Price', 'Quality rank']);
});

test('a figure the new screen no longer carries is named missing, never read as zero', () => {
  const s = snapshotOf(row(), '2026-12-01T10:00:00.000Z');
  const rd = reviewRead(s, row({ price: null, last_date: '2026-12-03' }));
  assert.deepEqual(rd.missing, ['price']);
  assert.match(reviewSentence(rd, day), /Not available now: price/);
});

test('same-session data is "no newer data", never "no change"', () => {
  const s = snapshotOf(row(), '2026-12-03T10:00:00.000Z');
  const rd = reviewRead(s, row());
  assert.equal(rd.kind, 'no-new-data');
  assert.match(reviewSentence(rd, day), /No newer data since you reviewed/);
  const later = reviewRead(s, row({ last_date: '2026-12-04' }));
  assert.equal(later.kind, 'unchanged');
});

test('a changed read names the count and the first changes', () => {
  const s = snapshotOf(row(), '2026-12-01T10:00:00.000Z');
  const rd = reviewRead(s, row({ price: 3410, last_date: '2026-12-04' }));
  assert.equal(rd.kind, 'changed');
  assert.match(reviewSentence(rd, day), /^1 change since you reviewed on 2026-12-01: price /);
});

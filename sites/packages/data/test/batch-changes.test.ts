import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batchChanges, batchSummaryText, memoFromBatch, rankChanges, type BatchChangeItem } from '../src/batch-changes.ts';

/* Alert batching + memo export (Phase 4; DESIGN.md §8.6 addendum): per-kind counts, items ranked
   by magnitude, a printed cap with the remainder counted per kind — never dropped silently —
   and a memo built from the batch's own strings and evidence lines. */
const DAY = '2026-12-04';
const item = (patch: Partial<BatchChangeItem> = {}): BatchChangeItem => ({
  kind: 'score', sym: 'ACME', name: 'Acme', magnitude: 14.8, evidenceId: 'chg-score-ACME',
  detail: 'Score 84.2, up 14.8 (was 69.4)',
  evidence: { source: 'Alpha screen', date: 'edition of 4 Dec 2026', method: 'Published weights.', caveat: 'A ranking aid, not a rating.' },
  ...patch,
});

test('counts are per kind, every kind present, ranked by magnitude', () => {
  const items = [
    item(),
    item({ sym: 'BETA', magnitude: 9, evidenceId: 'chg-score-BETA', detail: 'Score 60.0, up 9.0 (was 51.0)' }),
    item({ kind: 'move', sym: 'GAMMA', magnitude: -17.5, evidenceId: 'chg-move-GAMMA', detail: '−17.5% · ₹120.5', evidence: { source: 'Alpha screen', date: '4 Dec 2026' } }),
    item({ kind: 'entrant', sym: 'NEWCO', magnitude: null, evidenceId: 'chg-new-NEWCO', detail: 'Score 55.0 · ₹10.0', evidence: { source: 'Alpha screen', date: 'edition of 4 Dec 2026' } }),
    item({ kind: 'exit', sym: 'GONE', magnitude: null, evidenceId: 'chg-left-GONE', detail: 'Left the screen', evidence: { source: 'Alpha screen', date: 'edition of 4 Dec 2026' } }),
  ];
  const batch = batchChanges(items, { asOf: DAY, cap: 10 });
  assert.equal(batch.total, 5);
  assert.deepEqual(batch.counts, { score: 2, move: 1, rsi: 0, entrant: 1, exit: 1 });
  assert.equal(batch.remainder, 0);
  /* Largest magnitude first (the −17.5% move outranks the +14.8 score); unmeasured kinds last. */
  assert.deepEqual(batch.items.map((i) => i.sym), ['GAMMA', 'ACME', 'BETA', 'NEWCO', 'GONE']);
  assert.match(batchSummaryText(batch), /5 changes in this edition/);
  assert.match(batchSummaryText(batch), /All of them stand below/);
});

test('the cap prints the largest and counts the remainder per kind — nothing is dropped silently', () => {
  const items = Array.from({ length: 14 }, (_, i) => item({ sym: `S${i}`, magnitude: 20 - i, evidenceId: `chg-score-S${i}` }));
  items.push(item({ kind: 'move', sym: 'M1', magnitude: 6, evidenceId: 'chg-move-M1' }));
  const batch = batchChanges(items, { asOf: DAY, cap: 10 });
  assert.equal(batch.items.length, 10);
  assert.equal(batch.remainder, 5);
  assert.deepEqual(batch.remainderByKind, { score: 4, move: 1, rsi: 0, entrant: 0, exit: 0 });
  const text = batchSummaryText(batch);
  assert.match(text, /The 10 largest stand below; 5 more are counted, not listed/);
  assert.match(text, /4 score changes/);
  assert.match(text, /1 big day move/);
});

test('published totals beyond the listed items join the remainder, counted per kind', () => {
  const items = [item(), item({ kind: 'move', sym: 'M1', magnitude: 6, evidenceId: 'chg-move-M1' })];
  const batch = batchChanges(items, { asOf: DAY, cap: 10, totals: { score: 25, move: 3, rsi: 2, entrant: 0, exit: 0 } });
  assert.equal(batch.total, 30);
  assert.deepEqual(batch.counts, { score: 25, move: 3, rsi: 2, entrant: 0, exit: 0 });
  assert.equal(batch.items.length, 2);
  assert.equal(batch.remainder, 28);
  assert.deepEqual(batch.remainderByKind, { score: 24, move: 2, rsi: 2, entrant: 0, exit: 0 });
});

test('an empty edition batches to zero, and a zero cap prints nothing but counts everything', () => {
  const empty = batchChanges([], { asOf: DAY });
  assert.equal(empty.total, 0);
  assert.match(batchSummaryText(empty), /Nothing crossed/);
  const capped = batchChanges([item()], { asOf: DAY, cap: 0 });
  assert.equal(capped.items.length, 0);
  assert.equal(capped.remainder, 1);
});

test('ranking is a total order: magnitude, then kind, then symbol', () => {
  const items = [
    item({ kind: 'rsi', sym: 'ZZZ', magnitude: 10, evidenceId: 'chg-rsi-ZZZ' }),
    item({ kind: 'score', sym: 'AAA', magnitude: 10, evidenceId: 'chg-score-AAA' }),
    item({ kind: 'score', sym: 'BBB', magnitude: -10, evidenceId: 'chg-score-BBB' }),
  ];
  assert.deepEqual(rankChanges(items).map((i) => i.sym), ['AAA', 'BBB', 'ZZZ']);
  assert.deepEqual(rankChanges(items), rankChanges([...items].reverse()));
});

test('the memo carries the edition, the summary, and each printed item with its evidence lines', () => {
  const batch = batchChanges([item()], { asOf: DAY, cap: 10 });
  const memo = memoFromBatch(batch, { editionLabel: 'edition of 4 Dec 2026', sinceLabel: 'the screen of 28 Nov 2026' });
  assert.match(memo, /^# Change memo — edition of 4 Dec 2026/);
  assert.match(memo, /against the screen of 28 Nov 2026/);
  assert.match(memo, /1 change in this edition: 1 score change/);
  assert.match(memo, /\*\*ACME\*\* \(Acme\) — Score changes: Score 84\.2, up 14\.8 \(was 69\.4\)/);
  assert.match(memo, /Evidence: chg-score-ACME · Source: Alpha screen · Data date: edition of 4 Dec 2026 · Method: Published weights\. · Caveat: A ranking aid, not a rating\./);
  assert.match(memo, /Nothing was sent anywhere/);
});

test('the memo states the remainder as counts and never smuggles an unprinted item in', () => {
  const items = Array.from({ length: 12 }, (_, i) => item({ sym: `S${i}`, magnitude: 20 - i, evidenceId: `chg-score-S${i}`, detail: `detail ${i}` }));
  const batch = batchChanges(items, { asOf: DAY, cap: 10 });
  const memo = memoFromBatch(batch, { editionLabel: 'edition of 4 Dec 2026', sinceLabel: 'the screen of 28 Nov 2026' });
  assert.match(memo, /Below the printed cap, counted not listed: 2 score changes/);
  assert.doesNotMatch(memo, /detail 10/);
  assert.doesNotMatch(memo, /detail 11/);
});

// Task 2.4: a voided pick is served with status 'void' and none of the live outcome fields (entry, mark, r, pct, ladder).
// Before: the voided LVT LAURUSLABS pick of 23 Oct was served "open" with a mark and an R beside it (r 2.11 on the audit's day, 4.31 in the 31 Oct file).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { entryProofHash, entryProofPayload } from '../src/entryproof.ts';
import { applyCorrections, emptyLedger, entryTiming, evaluateLedger, intendedOpen, needsReplay, pickId, stampGateOn, summarizeLedger, validEntryReceipt, voidOutcomes, takenAtFor, type Correction, type Day, type EntryReceipt, type Ledger, type LedgerPick } from '../src/ledger.ts';
import { planAutoBook } from '../src/autobook.ts';
import type { Bar } from '../src/tracker.ts';

const mk = (sym: string, asOf = '2026-10-23', engine = 'LVT'): LedgerPick => ({ id: pickId(asOf, engine, sym), engine, sym, asOf, ref: 100, stop: 90, horizon: 40, score: 80, rank: 1 });
const live = { status: 'open' as const, final: false, entry: 101, entryDay: '2026-10-26', mark: 120, r: 2.11, pct: 18, sessions: 4, t1Hit: true, t1Day: '2026-10-28', t1Px: 115, markDay: '2026-10-30' };
const D = (iso: string) => takenAtFor(iso) - 10 * 3600 + 3 * 3600 + 15 * 60;
const bars: Bar[] = ['2026-10-23', '2026-10-26', '2026-10-27'].map((d, i) => ({ t: D(d), o: 100 + i, h: 103 + i, l: 99 + i, c: 101 + i }));

test('the writer: a voided pick is never replayed and leaves with no live outcome field', () => {
  const a = mk('LAURUSLABS'), b = mk('SBC', '2026-10-23', 'MOM');
  const l: Ledger = { ...emptyLedger('2026-10-31T00:00:00Z'), picks: [a, b], outcomes: { [a.id]: live, [b.id]: live }, voided: { [a.id]: 'rule bug' } };
  const out = evaluateLedger(l, { LAURUSLABS: bars, SBC: bars }, null, '2026-11-01T00:00:00Z').outcomes;
  assert.deepEqual(out[a.id], { status: 'void', final: true });
  assert.equal(out[b.id].status, 'open', 'a pick that is not voided is evaluated as before');
  for (const k of ['entry', 'mark', 'r', 'pct', 'exit', 't1Hit', 'markDay']) assert.ok(!(k in out[a.id]), `no ${k} on a voided pick`);
});
test('the reader: a file written before the rule is served clean, idempotently, and nothing else changes', () => {
  const a = mk('LAURUSLABS'), b = mk('SBC', '2026-10-23', 'MOM');
  const l: Ledger = { ...emptyLedger('2026-10-31T00:00:00Z'), picks: [a, b], outcomes: { [a.id]: live, [b.id]: live }, voided: { [a.id]: 'rule bug' } };
  const once = voidOutcomes(l); assert.deepEqual(once.outcomes[a.id], { status: 'void', final: true }); assert.equal(once.outcomes[b.id], l.outcomes[b.id]);
  assert.equal(voidOutcomes(once), once, 'a clean ledger comes back as the same object');
  const nov = { ...l, voided: undefined }; assert.equal(voidOutcomes(nov), nov, 'nothing voided, nothing touched');
});
test('totals and the auto book are unchanged by the status: voided picks were already left out of both', () => {
  const a = mk('LAURUSLABS'), b = mk('SBC', '2026-10-23', 'MOM');
  const l: Ledger = { ...emptyLedger('2026-10-31T00:00:00Z'), days: [{ asOf: '2026-10-23', recorded: 'x', engines: {} }], picks: [a, b], outcomes: { [a.id]: live, [b.id]: live }, voided: { [a.id]: 'rule bug' } };
  assert.deepEqual(summarizeLedger(voidOutcomes(l)).all, summarizeLedger(l).all);
  assert.deepEqual(planAutoBook(voidOutcomes(l)).taken.map((t) => t.pick.id), planAutoBook(l).taken.map((t) => t.pick.id));
});
test('the committed ledger: every voided pick reads void with no live field once served', () => {
  const l = JSON.parse(readFileSync(new URL('../ledger/ledger.json', import.meta.url), 'utf8')) as Ledger;
  const ids = Object.keys(l.voided ?? {}); assert.ok(ids.length >= 5);
  const served = voidOutcomes(l);
  for (const id of ids) assert.deepEqual(served.outcomes[id], { status: 'void', final: true }, id);
});

const digest = 'a'.repeat(64);
const proof = (sealedAt: string): EntryReceipt => ({ artifactId: 123, sealedAt, payloadSha256: digest, artifactSha256: digest });
const selected = (recorded: string, entryReceipt?: EntryReceipt): Day => ({
  asOf: '2026-12-03', recorded, rules: 'elig-2', engines: {}, entryInput: { screenSha256: digest, codeSha: 'b'.repeat(40) }, entryReceipt,
});
const pick = mk('EXAMPLE', '2026-12-03', 'MOM');
const ll = (d: Day, now: string): Ledger => {
  const l = { ...emptyLedger(now), days: [d], picks: [pick] };
  if (d.entryReceipt?.payloadSha256 === digest) d.entryReceipt.payloadSha256 = createHash('sha256').update(entryProofPayload(l, d)).digest('hex');
  return l;
};
const bb = (d: string, o = 101): Bar => ({ t: Date.parse(d + 'T03:45:00Z') / 1000, o, h: o + 2, l: o - 1, c: o + 1 });

test('sealed exact on-time picks may fill the intended opening, not a later available bar', () => {
  const n = '2026-12-07T10:30:00Z';
  const day = selected('2026-12-04T03:42:15Z', proof('2026-12-04T03:44:59.999Z'));
  assert.equal(validEntryReceipt(day, day.entryReceipt!), true);
  const l = ll(day, n);
  const barMap = [bb('2026-12-03',100), bb('2026-12-04'), bb('2026-12-07',102)];
  for (const sample of ['', 'abc', '₹'.repeat(120), entryProofPayload(l, day)]) {
    assert.equal(entryProofHash(sample), createHash('sha256').update(sample).digest('hex'));
  }
  assert.equal(planAutoBook({ ...l, picks: [{ ...pick, stop: 89 }] }).taken.length, 0, 'mutated pick is not sealed');
  assert.equal(planAutoBook({ ...l, days: [{ ...day, rules: 'edited' }] }).taken.length, 0, 'mutated rule version is not sealed');
  assert.equal(planAutoBook(l).taken[0]?.takenAt, Date.parse(day.recorded) / 1000);
  const good = evaluateLedger(l, { EXAMPLE: barMap }, null, n);
  assert.equal(good.outcomes[pick.id]?.entryDay, '2026-12-04');
  const missing = evaluateLedger(l, { EXAMPLE: [barMap[0],barMap[2]] }, null, n);
  assert.equal(missing.outcomes[pick.id]?.status, 'pending');
  assert.equal(missing.outcomes[pick.id]?.entryDay, undefined);
});
test('a gate annotation stamped after the seal keeps the receipt, and a night skipped while it could not verify replays from its opening', () => {
  const n = '2026-12-07T10:30:00Z';
  const day = selected('2026-12-03T11:00:00Z', proof('2026-12-04T03:44:59.999Z'));
  const sealed = ll(day, n);
  const stamped = stampGateOn(sealed, [{ d: '2026-12-03', on: true }]);
  assert.equal(stamped.picks[0].gateOn, true, 'the backfill still writes the annotation');
  assert.equal(entryTiming(stamped, '2026-12-03', n).state, 'ready', 'the annotation does not break the seal');
  assert.equal(planAutoBook(stamped).taken.length, 1);
  assert.equal(planAutoBook({ ...stamped, picks: [{ ...stamped.picks[0], stop: 89 }] }).taken.length, 0, 'a changed selection still breaks it');
  const barMap = [bb('2026-12-03', 100), bb('2026-12-04'), bb('2026-12-07', 102)];
  const wronglySkipped = { ...stamped, outcomes: { [pick.id]: { status: 'skipped' as const, final: true, skipReason: 'Missed entry · research only: no verified selection receipt before the 2026-12-04 NSE open.' } } };
  const replayed = evaluateLedger(wronglySkipped, { EXAMPLE: barMap }, null, n);
  assert.equal(replayed.outcomes[pick.id]?.entryDay, '2026-12-04');
  assert.notEqual(replayed.outcomes[pick.id]?.status, 'skipped');
  const otherSkip = { ...stamped, outcomes: { [pick.id]: { status: 'skipped' as const, final: true, skipReason: 'The entry rule was not met.' } } };
  assert.equal(evaluateLedger(otherSkip, { EXAMPLE: barMap }, null, n).outcomes[pick.id]?.status, 'skipped', 'any other skip stays final');
  assert.equal(needsReplay(wronglySkipped, pick, n), true, 'the nightly job fetches bars for a wrongly missed pick, or it could never replay');
  assert.equal(needsReplay(otherSkip, pick, n), false, 'a final skip for any other reason needs no bars');
  assert.equal(needsReplay({ ...wronglySkipped, voided: { [pick.id]: 'x' } }, pick, n), false, 'a voided pick never replays');
});
test('one ms before open matters; at-open, late, missing and unbound receipts never open or roll to Monday', () => {
  const now = '2026-12-07T10:30:00Z';
  const barMap = [bb('2026-12-03',100), bb('2026-12-04'), bb('2026-12-07',102)];
  const onTime = selected('2026-12-03T11:00:00Z', proof('2026-12-04T03:44:59.999Z'));
  const bad = [
    selected('2026-12-03T11:00:00Z', proof('2026-12-04T03:45:00.000Z')),
    selected('2026-12-04T04:53:54.051Z', proof('2026-12-04T05:00:00Z')),
    selected('2026-12-03T11:00:00Z'),
    { ...onTime, entryInput: undefined },
    { ...onTime, entryReceipt: { ...onTime.entryReceipt!, artifactId: 0 } },
    { ...onTime, entryReceipt: { ...onTime.entryReceipt!, payloadSha256: 'wrong' } },
  ];
  for (const day of bad) {
    const base = ll(day, now);
    assert.equal(planAutoBook(base).taken.length, 0);
    const l = { ...base, outcomes: { [pick.id]: { ...live, status: 'closed' as const, final: true } } };
    const e = evaluateLedger(l, { EXAMPLE: barMap }, null, now);
    assert.equal(e.outcomes[pick.id]?.status, 'skipped');
    assert.equal(e.outcomes[pick.id]?.entryDay, undefined);
    assert.equal(e.outcomes[pick.id]?.r, undefined);
    assert.equal(e.outcomes[pick.id]?.final, true);
    assert.equal(evaluateLedger(e, { EXAMPLE: barMap }, null, now).transitions?.length, e.transitions?.length);
  }
});
test('a receipt pending pre-open is not a fill; holiday/weekend and unverified year do not become opening dates', () => {
  const before = '2026-12-04T03:44:58Z';
  const pending = ll(selected('2026-12-03T11:00:00Z'), before);
  assert.equal(entryTiming(pending, pick.asOf).state, 'waiting');
  assert.equal(planAutoBook(pending).taken.length, 0);
  assert.equal(intendedOpen('2026-12-24')?.day, '2026-12-28'); // Dec 25 exchange holiday, then weekend
  assert.equal(intendedOpen('2026-12-31')?.day, '2027-01-01'); // the year end is not a gap: NSE/CMTR/78111
  assert.equal(intendedOpen('2027-12-31'), null);              // no confirmed 2028 calendar
  assert.equal(intendedOpen('2026-12-25'), null);              // not an ordinary signal day
});
test('December 1 correction leaves exact observations and old selected slots, without recognising a result or changing unrelated picks', () => {
  const manifest = JSON.parse(readFileSync(new URL('../ledger/corrections.json', import.meta.url), 'utf8')) as Correction[];
  const l = JSON.parse(readFileSync(new URL('../ledger/ledger.json', import.meta.url), 'utf8')) as Ledger;
  const cohort = l.picks.filter((p) => p.asOf === '2026-12-01');
  assert.equal(cohort.length, 14);
  const ids = new Set(cohort.map((p) => p.id));
  assert.deepEqual(new Set(manifest.filter((x) => x.asOf === '2026-12-01').map((x) => pickId(x.asOf, x.engine, x.sym!))), ids);
  assert.equal(cohort.filter((p) => l.voidBookThrough?.[p.id] === '2026-12-02').length, 3);
  assert.equal(l.correctionAudit?.filter((x) => ids.has(x.id) && x.previousOutcome.entryDay === '2026-12-02').length, 14);
  const projection = voidOutcomes(applyCorrections(l, manifest));
  assert.equal(planAutoBook(projection).taken.some((p) => ids.has(p.pick.id)), false);
  for (const p of cohort) assert.deepEqual(projection.outcomes[p.id], { status: 'void', final: true });
  const prior = structuredClone(l);
  for (const correction of l.correctionAudit ?? []) if (ids.has(correction.id)) {
    prior.outcomes[correction.id] = correction.previousOutcome;
    delete prior.voided?.[correction.id]; delete prior.voidBookThrough?.[correction.id];
  }
  const before = planAutoBook(prior).taken.filter((x) => x.pick.asOf <= '2026-12-02' && !ids.has(x.pick.id)).map((x) => x.pick.id);
  const after = planAutoBook(projection).taken.filter((x) => x.pick.asOf <= '2026-12-02').map((x) => x.pick.id);
  // Short-Term was retired on 28 Dec 2026, so the slot its voided GAIL pick held through 2 Dec is no longer reserved and the replay fills it.
  // That one change aside, the correction makes no hindsight replacement.
  assert.deepEqual(after.filter((id) => id !== '2026-12-02|QLT|TECHM'), before, 'no hindsight replacements');
  assert.ok(cohort.some((p) => p.id === '2026-12-01|ST|GAIL' && l.voidBookThrough?.[p.id]), 'the freed slot is the retired engine\'s');
  const snaps = JSON.parse(readFileSync(new URL('../ledger/book-snapshots.json', import.meta.url), 'utf8'));
  const correction = snaps.corrections.find((c: {day:string}) => c.day === '2026-12-02');
  assert.deepEqual(new Set(correction.affectedIds), ids);
  const revised = snaps.days.find((d: {day:string}) => d.day === '2026-12-02');
  assert.equal(correction.original.open, 200); assert.equal(correction.original.openR, 34.92);
  assert.equal(revised.open, 186); assert.equal(revised.openR, 37.88);
  assert.equal(revised.closed, correction.original.closed); assert.equal(revised.closedR, correction.original.closedR);
});
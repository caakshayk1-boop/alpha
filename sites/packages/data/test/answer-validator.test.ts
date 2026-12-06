/* The citation validator's proof cases (blueprint Ticket 9: "reject uncited factual claims and
 * mismatched numeric calculations"). Each case is a mutation of one valid answer, so a failure
 * names exactly the check that caught it: a fabricated figure, a missing citation, an unresolved
 * citation, evidence that does not match the registry, a stale as-of, a fresher-than-data as-of,
 * and advice-shaped language — including the case that passes on Alpha and is refused on
 * Tripwire, whose guard is stricter by AK's education-only decision. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateAnswer, validateOutcome, refusal,
  type AIAnswer, type RegistryRecord, type ValidationContext,
} from '../src/index.ts';

const REGISTRY: RegistryRecord[] = [
  {
    id: 'ask-edition', claim: 'The edition of 4 Dec 2026 — what changed in it',
    value: '900 of 990 companies carry a published score comparison',
    comparison: 'Against the screen of 28 Nov 2026: a score change counts at 5 points or more; a day move counts at 5% or more; an RSI change counts when its state changes.',
    source: 'Alpha screen', date: 'edition of 4 Dec 2026',
  },
  {
    id: 'ask-score-TCS', claim: 'Score 84.2 of 100 — Tata Consultancy Services', value: '84.2',
    comparison: 'Up 14.8 since the screen of 28 Nov 2026 (was 69.4)',
    source: 'Alpha screen', sourceHref: '/about/#screen', date: 'edition of 4 Dec 2026',
  },
];
const CTX: ValidationContext = { site: 'alpha', dataAsOf: '2026-12-04', registry: REGISTRY };

const valid = (): AIAnswer => ({
  kind: 'answer', contract: 1, id: 'ans-what-changed-TCS-2026-12-04', site: 'alpha',
  query: { type: 'what-changed', sym: 'TCS', aspect: 'all' },
  answer: 'What changed in Tata Consultancy Services in the edition of 4 Dec 2026.',
  claims: [{
    text: 'Tata Consultancy Services’ score rose 14.8 points to 84.2 since the screen of 28 Nov 2026 (was 69.4).',
    evidenceIds: ['ask-score-TCS'], figures: ['14.8', '84.2', '69.4'],
  }],
  evidence: [{ ...REGISTRY[1] }],
  coverage: 'The edition of 4 Dec 2026, against the screen of 28 Nov 2026.',
  limitations: [], nextActions: [], asOf: '2026-12-04', confidence: 'high',
  modelVersion: 'deterministic-local/1', promptVersion: 'templates/1',
});

const codes = (a: unknown, ctx: ValidationContext = CTX): string[] => {
  const r = validateAnswer(a, ctx);
  return r.ok ? [] : r.issues.map((i) => i.code);
};

test('the valid answer passes', () => {
  assert.deepEqual(validateAnswer(valid(), CTX), { ok: true });
});

test('a fabricated figure is caught — declared or merely printed', () => {
  const declared = valid();
  declared.claims[0].text = declared.claims[0].text.replace('14.8', '99.9');
  declared.claims[0].figures = ['99.9', '84.2', '69.4'];
  assert.ok(codes(declared).includes('figure-not-in-evidence'));

  const smuggled = valid();
  smuggled.claims[0].text = smuggled.claims[0].text.replace('14.8', '99.9');
  assert.ok(codes(smuggled).includes('figure-not-in-evidence'), 'an undeclared numeral in the text is still checked');
});

test('a missing citation is caught', () => {
  const a = valid();
  a.claims[0].evidenceIds = [];
  assert.ok(codes(a).includes('citation-missing'));
});

test('an unresolved citation is caught', () => {
  const a = valid();
  a.claims[0].evidenceIds = ['ask-score-NOPE'];
  assert.ok(codes(a).includes('citation-unresolved'));
});

test('evidence that does not match the registry byte-for-byte is caught', () => {
  const a = valid();
  a.evidence = [{ ...REGISTRY[1], value: '84.3' }];
  assert.ok(codes(a).includes('evidence-mismatch'));
});

test('a stale as-of is caught, and a fresher-than-data as-of is caught', () => {
  const stale = valid(); stale.asOf = '2026-12-01';
  assert.ok(codes(stale).includes('asof-stale'));
  const fresh = valid(); fresh.asOf = '2026-12-05';
  assert.ok(codes(fresh).includes('asof-fresher-than-data'));
  const none = valid(); none.asOf = '';
  assert.ok(codes(none).includes('asof-missing'));
});

test('advice-shaped language is refused on any site', () => {
  const a = valid();
  a.claims[0].text = 'You should buy this name now.';
  a.claims[0].figures = [];
  assert.ok(codes(a).includes('policy-advice'));
});

test('the Tripwire guard is stricter: hedged advice passes Alpha, refused on Tripwire', () => {
  const hedged = (site: 'alpha' | 'tripwire'): AIAnswer => ({
    ...valid(), site, id: `ans-x-${site}`,
    claims: [{ text: 'You could accumulate this name while it is quiet.', evidenceIds: ['ask-edition'], figures: [] }],
    evidence: [{ ...REGISTRY[0] }],
    answer: 'A note on the edition of 4 Dec 2026.',
  });
  assert.deepEqual(validateAnswer(hedged('alpha'), CTX), { ok: true });
  const tw = validateAnswer(hedged('tripwire'), { ...CTX, site: 'tripwire' });
  assert.equal(tw.ok, false);
  if (!tw.ok) assert.ok(tw.issues.some((i) => i.code === 'policy-advice'));
});

test('the paper book’s own record is a fact, not advice — the guard does not trip on it', () => {
  const a = valid();
  a.claims[0].text = 'The paper book bought this name in the edition of 4 Dec 2026 and its score rose 14.8 points to 84.2 since the screen of 28 Nov 2026 (was 69.4).';
  assert.deepEqual(validateAnswer(a, CTX), { ok: true });
});

test('a refusal is validated too: reason, message and the named gaps', () => {
  const good = refusal('alpha', 'not-published', 'The edition publishes no day move for Still Water.', ['a published day move for Still Water'], '2026-12-04');
  assert.deepEqual(validateOutcome(good, CTX), { ok: true });
  const badRefusal = refusal('alpha', 'not-published', '', [], '2026-12-04');
  assert.equal(validateOutcome(badRefusal, CTX).ok, false);
});

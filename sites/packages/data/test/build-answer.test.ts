/* The deterministic builder's proof: over a fixture edition, each query type produces the
 * contract outcome it should — and every answer it produces passes the validator against the
 * very records it returns. The gate is not trusted to the builder's say-so: validateOutcome runs
 * on every outcome here, answers and refusals alike. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnswer, validateOutcome,
  type AnswerDataset, type AnswerQuery, type AnswerRow, type ValidationContext,
} from '../src/index.ts';

const row = (extra: Partial<AnswerRow> & { sym: string; name: string }): AnswerRow => ({
  price: null, move: null, moveBasis: 'Published screen price', closeLabel: '4 Dec 2026',
  stalePrice: false, score: null, scoreDelta: null, rsi: null, rsiDelta: null,
  rsiBandFrom: null, rsiBandTo: null, ...extra,
});

const DS: AnswerDataset = {
  asOf: '2026-12-04', asOfLabel: '4 Dec 2026', editionLabel: 'edition of 4 Dec 2026',
  sinceLabel: 'the screen of 28 Nov 2026', screened: 990, scorePublished: 900,
  scoreFloor: 5, moveFloor: 5,
  scoreMethod: 'Published weights: 30% quality · 25% growth · 20% value · 25% technical.',
  scoreCaveat: 'A ranking aid, not a rating.',
  hrefFor: (sym) => `/company/${sym}/`,
  rows: [
    row({ sym: 'TCS', name: 'Tata Consultancy Services', price: 4100.5, move: 6.2, score: 84.2, scoreDelta: 14.8, rsi: 58, rsiDelta: 11, rsiBandFrom: 'near neutral', rsiBandTo: 'warm' }),
    row({ sym: 'INFY', name: 'Infosys', price: 1900, move: -5.4, score: 61, scoreDelta: -6, rsi: 40, rsiDelta: -8, rsiBandFrom: 'near neutral', rsiBandTo: 'cool' }),
    row({ sym: 'QUIET', name: 'Quiet Industries', price: 100, move: 1.2, score: 55, scoreDelta: 2.1, rsi: 50, rsiDelta: 1, rsiBandFrom: 'near neutral', rsiBandTo: 'near neutral' }),
    row({ sym: 'PARTIAL', name: 'Partial Data', price: 50, move: 0.5, rsi: 44 }),
    row({ sym: 'STALE', name: 'Still Water', stalePrice: true }),
  ],
};
const CTX = (records: ValidationContext['registry']): ValidationContext => ({ site: 'alpha', dataAsOf: '2026-12-04', registry: records });

const build = (query: AnswerQuery) => {
  const built = buildAnswer('alpha', query, DS);
  const verdict = validateOutcome(built.outcome, CTX(built.records));
  assert.deepEqual(verdict, { ok: true }, `built outcome must validate: ${JSON.stringify(built.outcome)} vs ${JSON.stringify(verdict)}`);
  return built;
};

test('what changed — a company that changed on every axis', () => {
  const { outcome } = build({ type: 'what-changed', sym: 'TCS', aspect: 'all' });
  assert.equal(outcome.kind, 'answer');
  if (outcome.kind !== 'answer') return;
  assert.equal(outcome.claims.length, 3);
  assert.match(outcome.claims[0].text, /score rose 14\.8 points to 84\.2/);
  assert.match(outcome.claims[1].text, /moved \+6\.2% on the day/);
  assert.match(outcome.claims[2].text, /RSI state changed from near neutral to warm/);
  assert.ok(outcome.limitations.includes('A ranking aid, not a rating.'));
  assert.equal(outcome.asOf, '2026-12-04');
});

test('what changed — a quiet company is answered, not refused, and stood on its own figures', () => {
  const { outcome } = build({ type: 'what-changed', sym: 'QUIET', aspect: 'all' });
  assert.equal(outcome.kind, 'answer');
  if (outcome.kind !== 'answer') return;
  assert.equal(outcome.claims.length, 1);
  assert.match(outcome.claims[0].text, /None of it crossed the edition’s floors/);
  assert.match(outcome.claims[0].text, /its score change was \+2\.1/);
  assert.match(outcome.claims[0].text, /its day move was \+1\.2%/);
});

test('what changed, score aspect — a sub-floor move is stated with the floor beside it', () => {
  const { outcome } = build({ type: 'what-changed', sym: 'QUIET', aspect: 'score' });
  assert.equal(outcome.kind, 'answer');
  if (outcome.kind !== 'answer') return;
  assert.match(outcome.claims[0].text, /inside the 5-point floor/);
});

test('what changed — a partial row answers from what is published and names the rest', () => {
  const { outcome } = build({ type: 'what-changed', sym: 'PARTIAL', aspect: 'all' });
  assert.equal(outcome.kind, 'answer');
  if (outcome.kind !== 'answer') return;
  assert.match(outcome.claims[0].text, /its day move was \+0\.5%/);
  assert.ok(outcome.limitations.some((l) => l.includes('no score comparison for Partial Data')));
  assert.ok(outcome.limitations.some((l) => l.includes('no RSI comparison for Partial Data')));
});

test('why did it move — a big move is answered with the cause limit on its face', () => {
  const { outcome } = build({ type: 'why-move', sym: 'TCS' });
  assert.equal(outcome.kind, 'answer');
  if (outcome.kind !== 'answer') return;
  assert.match(outcome.claims[0].text, /moved \+6\.2% on the day, measured on the close of 4 Dec 2026/);
  assert.ok(outcome.limitations.some((l) => l.includes('does not publish a cause')));
  assert.equal(outcome.confidence, 'medium');
});

test('why did it move — a small move is answered against the floor', () => {
  const { outcome } = build({ type: 'why-move', sym: 'QUIET' });
  assert.equal(outcome.kind, 'answer');
  if (outcome.kind !== 'answer') return;
  assert.match(outcome.claims[0].text, /inside the edition’s 5% floor/);
});

test('why did it move — an unpublished move is refused, in the refusal shape', () => {
  const { outcome } = build({ type: 'why-move', sym: 'STALE' });
  assert.equal(outcome.kind, 'refusal');
  if (outcome.kind !== 'refusal') return;
  assert.equal(outcome.reason, 'not-published');
  assert.match(outcome.message, /flags Still Water’s price stale/);
  assert.deepEqual(outcome.missing, ['a published day move for Still Water']);
});

test('compare — two published companies, stood side by side', () => {
  const { outcome } = build({ type: 'compare', a: 'TCS', b: 'INFY' });
  assert.equal(outcome.kind, 'answer');
  if (outcome.kind !== 'answer') return;
  assert.match(outcome.claims[0].text, /score is 84\.2 against Infosys’s 61\.0/);
  assert.ok(outcome.claims.some((c) => /score rose 14\.8 points and Infosys’s score fell 6\.0 points/.test(c.text)));
  assert.equal(outcome.nextActions.length, 2);
});

test('compare — a company with nothing published is refused, naming it', () => {
  const { outcome } = build({ type: 'compare', a: 'TCS', b: 'STALE' });
  assert.equal(outcome.kind, 'refusal');
  if (outcome.kind !== 'refusal') return;
  assert.equal(outcome.reason, 'not-published');
  assert.deepEqual(outcome.missing, ['published figures for Still Water']);
});

test('a company outside the dataset is refused as unknown', () => {
  const { outcome } = build({ type: 'what-changed', sym: 'ZZZZ', aspect: 'all' });
  assert.equal(outcome.kind, 'refusal');
  if (outcome.kind !== 'refusal') return;
  assert.equal(outcome.reason, 'unknown-company');
});

test('every query over every fixture row produces an outcome that validates', () => {
  const queries: AnswerQuery[] = [];
  for (const r of DS.rows) {
    queries.push({ type: 'what-changed', sym: r.sym, aspect: 'all' });
    queries.push({ type: 'what-changed', sym: r.sym, aspect: 'score' });
    queries.push({ type: 'what-changed', sym: r.sym, aspect: 'rsi' });
    queries.push({ type: 'what-changed', sym: r.sym, aspect: 'move' });
    queries.push({ type: 'why-move', sym: r.sym });
  }
  for (const a of DS.rows) for (const b of DS.rows) if (a.sym !== b.sym) queries.push({ type: 'compare', a: a.sym, b: b.sym });
  for (const q of queries) build(q);
});

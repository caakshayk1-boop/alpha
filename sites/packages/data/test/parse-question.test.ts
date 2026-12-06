/* The NL parser's fixture proof (blueprint Phase 3): a fixed set of questions → expected query
 * objects (or expected failures). Deterministic by construction — the same question against the
 * same universe must always produce the same object, so the fixtures are the contract. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuestion, resolveEntity, type UniverseEntry } from '../src/index.ts';

const UNIVERSE: UniverseEntry[] = [
  { sym: 'TCS', name: 'Tata Consultancy Services' },
  { sym: 'INFY', name: 'Infosys' },
  { sym: 'RELIANCE', name: 'Reliance Industries' },
  { sym: 'TATAMOTORS', name: 'Tata Motors' },
  { sym: 'TATASTEEL', name: 'Tata Steel' },
  { sym: 'HDFCBANK', name: 'HDFC Bank' },
  { sym: 'M&M', name: 'Mahindra & Mahindra' },
];

const ok = (raw: string) => {
  const r = parseQuestion(raw, UNIVERSE);
  assert.equal(r.ok, true, `expected parse: ${raw} → ${JSON.stringify(r)}`);
  return r.ok ? r.query : never();
};
const never = () => { throw new Error('unreachable'); };

test('why did X move — symbol, name, and aspect verbs', () => {
  assert.deepEqual(ok('Why did TCS move?'), { type: 'why-move', sym: 'TCS' });
  assert.deepEqual(ok('why did Reliance Industries fall'), { type: 'why-move', sym: 'RELIANCE' });
  assert.deepEqual(ok('Why is HDFC Bank down?'), { type: 'why-move', sym: 'HDFCBANK' });
  assert.deepEqual(ok('why did infosys rally'), { type: 'why-move', sym: 'INFY' });
  assert.deepEqual(ok('Why did Mahindra & Mahindra jump?'), { type: 'why-move', sym: 'M&M' });
});

test('what changed in X — all aspects, scoped aspects, possessives', () => {
  assert.deepEqual(ok('What changed in Infosys?'), { type: 'what-changed', sym: 'INFY', aspect: 'all' });
  assert.deepEqual(ok('what changed in TCS score'), { type: 'what-changed', sym: 'TCS', aspect: 'score' });
  assert.deepEqual(ok("What changed in TCS's RSI?"), { type: 'what-changed', sym: 'TCS', aspect: 'rsi' });
  assert.deepEqual(ok('changes in Reliance Industries'), { type: 'what-changed', sym: 'RELIANCE', aspect: 'all' });
  assert.deepEqual(ok('score of TCS'), { type: 'what-changed', sym: 'TCS', aspect: 'score' });
});

test("why did X's score change — a what-changed question scoped to the score", () => {
  assert.deepEqual(ok("Why did TCS's score change?"), { type: 'what-changed', sym: 'TCS', aspect: 'score' });
  assert.deepEqual(ok('why did Infosys score fall'), { type: 'what-changed', sym: 'INFY', aspect: 'score' });
  assert.deepEqual(ok("how did HDFC Bank's score change"), { type: 'what-changed', sym: 'HDFCBANK', aspect: 'score' });
});

test('compare A and B — and, vs, names with shared prefixes', () => {
  assert.deepEqual(ok('Compare TCS and Infosys'), { type: 'compare', a: 'TCS', b: 'INFY' });
  assert.deepEqual(ok('TCS vs INFY'), { type: 'compare', a: 'TCS', b: 'INFY' });
  assert.deepEqual(ok('compare Tata Motors and Tata Steel'), { type: 'compare', a: 'TATAMOTORS', b: 'TATASTEEL' });
  assert.deepEqual(ok('Compare Reliance Industries with HDFC Bank'), { type: 'compare', a: 'RELIANCE', b: 'HDFCBANK' });
});

test('failures are named, never guessed', () => {
  const unknown = parseQuestion('What changed in Zomato?', UNIVERSE);
  assert.deepEqual(unknown, { ok: false, reason: 'unknown-company', entity: 'zomato' });

  const ambiguous = parseQuestion('What changed in Tata?', UNIVERSE);
  assert.equal(ambiguous.ok, false);
  if (!ambiguous.ok) {
    assert.equal(ambiguous.reason, 'ambiguous-company');
    assert.deepEqual(ambiguous.candidates, ['TATAMOTORS', 'TATASTEEL', 'TCS']);
  }

  assert.deepEqual(parseQuestion('Show me the weather', UNIVERSE), { ok: false, reason: 'unparseable' });
  assert.deepEqual(parseQuestion('TCS', UNIVERSE), { ok: false, reason: 'unparseable' });
  assert.deepEqual(parseQuestion('compare TCS and TCS', UNIVERSE), { ok: false, reason: 'unparseable', entity: 'tcs' });
  assert.deepEqual(parseQuestion('', UNIVERSE), { ok: false, reason: 'unparseable' });
  assert.deepEqual(parseQuestion('why did the market move', UNIVERSE), { ok: false, reason: 'unknown-company', entity: 'the market' });
});

test('resolveEntity order: symbol > exact name > unique prefix > unique containment', () => {
  assert.deepEqual(resolveEntity('tcs', UNIVERSE), { sym: 'TCS' });
  assert.deepEqual(resolveEntity('Infosys', UNIVERSE), { sym: 'INFY' });
  assert.deepEqual(resolveEntity('Reliance', UNIVERSE), { sym: 'RELIANCE' });
  assert.deepEqual(resolveEntity('HDFC', UNIVERSE), { sym: 'HDFCBANK' });
  assert.deepEqual(resolveEntity('Consultancy', UNIVERSE), { sym: 'TCS' });
  assert.equal(resolveEntity('Bank of Nowhere', UNIVERSE), null);
});

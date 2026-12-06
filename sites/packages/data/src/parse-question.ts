/** Natural-language → query parsing (blueprint §11 Level 3 + Phase 3; DESIGN.md §8.6): a small,
 *  deterministic grammar over the question shapes the playbook names — "why did X move",
 *  "compare A and B", "what changed in …" — and nothing else. No model, no network, no guessing:
 *  a question either matches a shape and resolves its companies against the published universe,
 *  or it does not parse, and the surface falls back to its ordinary search behaviour unchanged.
 *  The same question against the same universe always produces the same query object, which is
 *  what makes the fixture suite in test/parse-question.test.ts a proof rather than a sample. */
import type { AnswerQuery } from './answer.ts';

export interface UniverseEntry { sym: string; name: string }

export type ParseFailureReason = 'unparseable' | 'unknown-company' | 'ambiguous-company';
export type ParseResult =
  | { ok: true; query: AnswerQuery }
  | { ok: false; reason: ParseFailureReason; /** the entity text that failed, when one was named */ entity?: string; candidates?: string[] };

const normName = (s: string): string => s
  .toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ')
  .replace(/\b(limited|ltd)\b/g, '').trim();

type Resolution = { sym: string } | { ambiguous: string[] } | null;

/** Resolve one named company against the universe, deterministically: an exact symbol beats an
 *  exact name, a unique name prefix beats a unique containment; ties are ambiguity, never a guess.
 *  Candidates are returned in symbol order so the refusal can name them. */
export function resolveEntity(raw: string, universe: UniverseEntry[]): Resolution {
  const text = raw.trim().replace(/['’]s$/, '').trim();
  if (!text) return null;
  const upper = text.toUpperCase();
  const bySym = universe.find((u) => u.sym.toUpperCase() === upper);
  if (bySym) return { sym: bySym.sym };
  const want = normName(text);
  if (!want) return null;
  const named = universe.map((u) => ({ sym: u.sym, name: normName(u.name) }));
  const exact = named.filter((u) => u.name === want);
  if (exact.length === 1) return { sym: exact[0].sym };
  if (exact.length > 1) return { ambiguous: exact.map((u) => u.sym).sort() };
  const prefix = named.filter((u) => u.name.startsWith(want));
  if (prefix.length === 1) return { sym: prefix[0].sym };
  if (prefix.length > 1) return { ambiguous: prefix.map((u) => u.sym).sort() };
  const contains = named.filter((u) => u.name.includes(want));
  if (contains.length === 1) return { sym: contains[0].sym };
  if (contains.length > 1) return { ambiguous: contains.map((u) => u.sym).sort() };
  return null;
}

const fail = (reason: ParseFailureReason, entity?: string, candidates?: string[]): ParseResult =>
  ({ ok: false, reason, ...(entity ? { entity } : {}), ...(candidates ? { candidates } : {}) });

function resolveOrFail(text: string, universe: UniverseEntry[]): { sym: string } | { failure: ParseResult } {
  const r = resolveEntity(text, universe);
  if (r && 'sym' in r) return { sym: r.sym };
  if (r && 'ambiguous' in r) return { failure: fail('ambiguous-company', text.trim(), r.ambiguous.slice(0, 5)) };
  return { failure: fail('unknown-company', text.trim()) };
}

const MOVE_VERBS = 'move|moved|rise|rose|risen|fall|fell|fallen|drop|dropped|jump|jumped|slide|slid|climb|climbed|rally|rallied|tank|tanked|tumble|tumbled|go up|go down|gone up|gone down';

/** Parse one question. Matching runs on a lowercased, punctuation-light copy; entity text is
 *  sliced from it and resolved case-insensitively, so "Why did TCS move?" and "why did tcs
 *  move" are the same question. */
export function parseQuestion(raw: string, universe: UniverseEntry[]): ParseResult {
  if (typeof raw !== 'string') return fail('unparseable');
  const q = raw.trim().replace(/\s+/g, ' ').replace(/[?.!]+$/, '').toLowerCase();
  if (!q) return fail('unparseable');

  /* compare A and B — also "A vs B". */
  let m = q.match(/^compare\s+(.+?)\s+(?:and|with|vs\.?|versus)\s+(.+)$/) ?? q.match(/^(.+?)\s+vs\.?\s+(.+)$/);
  if (m) {
    const a = resolveOrFail(m[1], universe); if ('failure' in a) return a.failure;
    const b = resolveOrFail(m[2], universe); if ('failure' in b) return b.failure;
    if (a.sym === b.sym) return fail('unparseable', m[1]);
    return { ok: true, query: { type: 'compare', a: a.sym, b: b.sym } };
  }

  /* why did X's score change — the "why" of a score is answered by the change itself, so this is
   * a what-changed question scoped to the score. */
  m = q.match(new RegExp(`^why\\s+(?:did|has)\\s+(.+?)(?:'s)?\\s+score\\s+(?:${MOVE_VERBS}|change|changed)\\b`))
    ?? q.match(/^how\s+did\s+(.+?)(?:'s)?\s+score\s+change\b/);
  if (m) {
    const r = resolveOrFail(m[1], universe); if ('failure' in r) return r.failure;
    return { ok: true, query: { type: 'what-changed', sym: r.sym, aspect: 'score' } };
  }

  /* why did X move / why is X up */
  m = q.match(new RegExp(`^why\\s+(?:did|has)\\s+(.+?)\\s+(?:${MOVE_VERBS})\\b`))
    ?? q.match(/^why\s+is\s+(.+?)\s+(up|down)\b/);
  if (m) {
    const r = resolveOrFail(m[1], universe); if ('failure' in r) return r.failure;
    return { ok: true, query: { type: 'why-move', sym: r.sym } };
  }

  /* what changed in X — with an optional aspect named anywhere in the question. */
  m = q.match(/^what\s+(?:changed|happened)\s+(?:in|for|with|to)\s+(.+)$/)
    ?? q.match(/^(?:changes?|updates?)\s+(?:in|for)\s+(.+)$/)
    ?? q.match(/^how\s+did\s+(.+?)\s+change\b/);
  if (m) {
    let entity = m[1];
    let aspect: 'all' | 'score' | 'rsi' | 'move' = 'all';
    const am = entity.match(/^(.*?)(?:'s)?\s+(score|rsi|price)\s*$/);
    if (am) { entity = am[1]; aspect = am[2] === 'price' ? 'move' : (am[2] as 'score' | 'rsi'); }
    const r = resolveOrFail(entity, universe); if ('failure' in r) return r.failure;
    return { ok: true, query: { type: 'what-changed', sym: r.sym, aspect } };
  }

  /* the score / rsi of X */
  m = q.match(/^(score|rsi)\s+(?:of|for)\s+(.+)$/);
  if (m) {
    const r = resolveOrFail(m[2], universe); if ('failure' in r) return r.failure;
    return { ok: true, query: { type: 'what-changed', sym: r.sym, aspect: m[1] as 'score' | 'rsi' } };
  }

  return fail('unparseable');
}

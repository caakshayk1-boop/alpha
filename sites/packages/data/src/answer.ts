/** The AI answer contract (blueprint §11 + Phase 3; DESIGN.md §8.6): every AI-style answer on the
 *  three sites is an object of this shape or it is not shown. The contract is the family's evidence
 *  rule made executable — a claim exists only with the evidence records (§8.3 registry entries) it
 *  stands on, every figure in a claim is a string the cited evidence itself prints, and the answer
 *  carries the as-of of the data it stands on. There is no model behind this contract: answers are
 *  built deterministically from published data, on the reader's device, and `modelVersion` /
 *  `promptVersion` name that builder and its templates so an answer can be audited to the code that
 *  produced it. Versioned: a breaking change to this shape is a new contract version, never an edit
 *  in place — answers cite `contract: 1` and the validator rejects anything else. */

/** The contract version this module defines. */
export const ANSWER_CONTRACT_VERSION = 1 as const;

/** The deterministic local builder's audit names (no external model is called, ever). */
export const ANSWER_MODEL_VERSION = 'deterministic-local/1';
export const ANSWER_PROMPT_VERSION = 'templates/1';

export type AnswerSite = 'alpha' | 'tripwire' | 'rulebook';
export type AnswerConfidence = 'high' | 'medium' | 'low';

/** The query types the NL parser (parse-question.ts) may produce and the builder must answer or
 *  refuse. One type per question shape the playbook names; anything else is not a query. */
export type AnswerQuery =
  | { type: 'why-move'; sym: string }
  | { type: 'what-changed'; sym: string; aspect: 'all' | 'score' | 'rsi' | 'move' }
  | { type: 'compare'; a: string; b: string };

/** One claim of an answer: the sentence, the evidence records it stands on, and the exact published
 *  strings its figures rest on. `figures` is not decoration — the validator requires each one to
 *  appear byte-for-byte in the cited records' own strings, and requires every numeral printed in
 *  `text` to be among them in substance (see validate-answer.ts). */
export interface AnswerClaim {
  text: string;
  evidenceIds: string[];
  figures: string[];
}

/** An evidence entry inside an answer: a faithful copy of a §8.3 registry record — the same id and
 *  the same strings. The validator compares the copy against the registry byte-for-byte, so an
 *  answer can never carry evidence the registry does not hold. */
export interface AnswerEvidence {
  id: string;
  claim: string;
  value: string;
  comparison?: string;
  method?: string;
  source: string;
  sourceHref?: string;
  date?: string;
  coverage?: string;
  caveat?: string;
}

export interface AnswerNextAction { label: string; href: string }

export interface AIAnswer {
  kind: 'answer';
  contract: typeof ANSWER_CONTRACT_VERSION;
  id: string;
  site: AnswerSite;
  query: AnswerQuery;
  /** The standfirst: the answer in a sentence or two. Its numerals are validated like a claim's. */
  answer: string;
  claims: AnswerClaim[];
  evidence: AnswerEvidence[];
  /** What the answer stands on, in words: the edition, the coverage of its evidence. */
  coverage: string;
  /** What the answer cannot do, stated on its face — a cause not published, a figure not carried. */
  limitations: string[];
  nextActions: AnswerNextAction[];
  /** The data date the answer stands on (the edition's own date), never a fresher claim. */
  asOf: string;
  confidence: AnswerConfidence;
  modelVersion: string;
  promptVersion: string;
}

/** Why an answer was refused. `unparseable` — the question is not a shape the contract answers;
 *  `unknown-company` / `ambiguous-company` — the name does not resolve against the published
 *  universe; `not-published` — the data does not publish what the question needs; `no-evidence` —
 *  a claim could not be stood on evidence; `policy` — the answer would be advice-shaped;
 *  `invalid` — a built answer failed validation and was withheld rather than shown unchecked. */
export type RefusalReason =
  | 'unparseable' | 'unknown-company' | 'ambiguous-company'
  | 'not-published' | 'no-evidence' | 'policy' | 'invalid';

/** The refusal shape: when the evidence is insufficient the surface renders this, never a guess.
 *  It names what was asked, what is missing, and the date of the data that was searched. */
export interface AIRefusal {
  kind: 'refusal';
  contract: typeof ANSWER_CONTRACT_VERSION;
  site: AnswerSite;
  reason: RefusalReason;
  /** The sentence the surface prints: what it cannot answer, and why. */
  message: string;
  /** The named gaps — the figure, record or resolution that is missing. */
  missing: string[];
  /** The data date that was searched; null when there was no data to search. */
  asOf: string | null;
  query?: AnswerQuery;
}

export type AnswerOutcome = AIAnswer | AIRefusal;

export const refusal = (
  site: AnswerSite, reason: RefusalReason, message: string, missing: string[],
  asOf: string | null, query?: AnswerQuery,
): AIRefusal => ({
  kind: 'refusal', contract: ANSWER_CONTRACT_VERSION, site, reason, message, missing, asOf,
  ...(query ? { query } : {}),
});

/** Numerals as the family's surfaces print them: an optional currency mark, an optional sign
 *  (ASCII or the U+2212 minus the surfaces use), digits with Indian-grouping commas, an optional
 *  decimal part, an optional percent. The validator extracts these from claim text so a figure
 *  cannot be printed that the evidence does not carry. Word-numerals ("five") are not figures. */
const NUMERAL_RE = /(?:₹\s*)?[+−-]?\d[\d,]*(?:\.\d+)?%?/g;

export function numericTokens(text: string): string[] {
  if (typeof text !== 'string') return [];
  const out: string[] = [];
  for (const m of text.matchAll(NUMERAL_RE)) {
    /* A comma is a grouping separator only between digits — a trailing one is punctuation
     * ("28 Nov 2026, …") and is not part of the figure. */
    const tok = m[0].replace(/\s+/g, '').replace(/,+$/, '').trim();
    if (tok) out.push(tok);
  }
  return out;
}

/** The citation validator + policy guard (blueprint §11, Ticket 9; DESIGN.md §8.6): the gate every
 *  answer passes before a surface may render it. Pure and deterministic — the same answer against
 *  the same registry and data date always gets the same verdict. It checks, in order:
 *
 *    shape        the object is a contract-1 answer for this site, with claims, evidence, coverage
 *                 and audit versions present;
 *    as-of        the answer's as-of is a real date and is the data's own date — a fresher claim is
 *                 `asof-fresher-than-data`, an older one `asof-stale`;
 *    citation     every claim cites at least one evidence id, every cited id resolves in the
 *                 registry, and the answer's evidence copies match the registry byte-for-byte
 *                 (`evidence-mismatch`) — an answer cannot carry evidence the registry does not hold;
 *    figures      every declared figure appears byte-for-byte in the cited records' own strings,
 *                 and every numeral printed in a claim (or the standfirst) is carried by the
 *                 evidence it cites (`figure-not-in-evidence`) — a fabricated figure fails here;
 *    policy       the answer's text is scanned for advice-shaped language (`policy-advice`).
 *                 The shared guard binds all three sites; Tripwire, education/software only by
 *                 AK's §22 decision, carries extra patterns — a borderline text that passes on
 *                 Alpha is refused on Tripwire.
 *
 *  A refusal outcome is validated too: it must name its reason, print a message, and list what is
 *  missing. Nothing renders without one of these two verdicts. */
import {
  ANSWER_CONTRACT_VERSION, numericTokens,
  type AIAnswer, type AIRefusal, type AnswerOutcome, type AnswerSite,
} from './answer.ts';

/** A registry record as the §8.3 evidence model normalises it (packages/ui evidence.mjs). The
 *  validator reads only these fields; a record is the surface's own published strings. */
export interface RegistryRecord {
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

export interface ValidationContext {
  site: AnswerSite;
  /** The data date the answer must stand on (the edition's own date); null when there is no data. */
  dataAsOf: string | null;
  registry: RegistryRecord[];
}

export interface ValidationIssue { code: string; message: string }
export type ValidationResult = { ok: true } | { ok: false; issues: ValidationIssue[] };

const str = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

/** The strings of a record an answer's figures may rest on — everything the drawer would print. */
const recordBlob = (r: RegistryRecord): string =>
  [r.claim, r.value, r.comparison, r.method, r.source, r.date, r.coverage, r.caveat]
    .filter((s): s is string => typeof s === 'string').join('\n');

/* ── the policy guard ──────────────────────────────────────────────────────────────────────────
 * Advice-shaped language: a recommendation, an imperative to trade, a rating, a target, a
 * forecast. Patterns are deliberately narrow — the paper book's own record ("the book bought",
 * past tense, third person) is a fact, not advice, and must never trip the guard. */
const ADVICE_PATTERNS: { code: string; re: RegExp }[] = [
  { code: 'policy-advice', re: /\byou should (buy|sell|hold|invest|exit|accumulate|book)\b/i },
  { code: 'policy-advice', re: /\b(we recommend|i recommend|recommendation is to|recommended (buy|sell|action))\b/i },
  { code: 'policy-advice', re: /\b(strong buy|strong sell|buy rating|sell rating|is a buy\b|is a sell\b)\b/i },
  { code: 'policy-advice', re: /\bconsider (buying|selling|investing in|accumulating)\b/i },
  { code: 'policy-advice', re: /\b(price target|target price)\b/i },
  { code: 'policy-forecast', re: /\bwill (rise|fall|double|treble|outperform|underperform|rally|crash)\b/i },
];
/** Tripwire's extra guard (education/software only — no advice, now or later): second-person
 *  possibilities and trade verbs addressed to the reader are advice there even when hedged. */
const TRIPWIRE_EXTRA_PATTERNS: { code: string; re: RegExp }[] = [
  { code: 'policy-advice', re: /\byou (could|might|may) (buy|sell|invest in|accumulate)\b/i },
  { code: 'policy-advice', re: /\b(accumulate|book profits?|exit your position|enter (a|the) (trade|position)|top pick)\b/i },
];

export function policyIssues(texts: string[], site: AnswerSite): ValidationIssue[] {
  const patterns = site === 'tripwire' ? [...ADVICE_PATTERNS, ...TRIPWIRE_EXTRA_PATTERNS] : ADVICE_PATTERNS;
  const issues: ValidationIssue[] = [];
  for (const text of texts) {
    if (!str(text)) continue;
    for (const p of patterns) {
      const m = p.re.exec(text);
      if (m) issues.push({ code: p.code, message: `advice-shaped language on ${site}: “${m[0]}”` });
    }
  }
  return issues;
}

/* ── the answer gate ───────────────────────────────────────────────────────────────────────── */

export function validateAnswer(raw: unknown, ctx: ValidationContext): ValidationResult {
  const issues: ValidationIssue[] = [];
  const bad = (code: string, message: string) => issues.push({ code, message });

  if (!raw || typeof raw !== 'object') return { ok: false, issues: [{ code: 'shape', message: 'not an object' }] };
  const a = raw as Partial<AIAnswer>;
  if (a.kind !== 'answer') bad('shape', 'kind is not "answer"');
  if (a.contract !== ANSWER_CONTRACT_VERSION) bad('shape', `contract is not ${ANSWER_CONTRACT_VERSION}`);
  if (a.site !== ctx.site) bad('shape', `site is not ${ctx.site}`);
  if (!str(a.id)) bad('shape', 'id missing');
  if (!str(a.answer)) bad('shape', 'answer text missing');
  if (!str(a.coverage)) bad('shape', 'coverage missing');
  if (!str(a.modelVersion) || !str(a.promptVersion)) bad('shape', 'audit versions missing');
  if (!Array.isArray(a.claims) || !a.claims.length) bad('shape', 'no claims');
  if (!Array.isArray(a.evidence) || !a.evidence.length) bad('shape', 'no evidence');
  if (!Array.isArray(a.limitations)) bad('shape', 'limitations missing');
  if (!Array.isArray(a.nextActions)) bad('shape', 'nextActions missing');
  if (issues.length) return { ok: false, issues };

  const ans = a as AIAnswer;

  /* as-of: a real date, and the data's own date — never fresher, never silently older. */
  if (!str(ans.asOf) || !DATE_RE.test(ans.asOf) || Number.isNaN(Date.parse(ans.asOf))) {
    bad('asof-missing', 'as-of is absent or not a date');
  } else if (!ctx.dataAsOf) {
    bad('asof-unverifiable', 'no data date to stand the answer on');
  } else {
    const mine = ans.asOf.slice(0, 10), data = ctx.dataAsOf.slice(0, 10);
    if (mine > data) bad('asof-fresher-than-data', `as-of ${mine} is fresher than the data's ${data}`);
    else if (mine < data) bad('asof-stale', `as-of ${mine} is older than the data's ${data}`);
  }

  /* citation: claims cite, ids resolve, copies match the registry byte-for-byte. */
  const byId = new Map(ctx.registry.map((r) => [r.id, r] as const));
  const cited = new Set<string>();
  for (const [i, claim] of ans.claims.entries()) {
    if (!str(claim?.text)) { bad('shape', `claim ${i} has no text`); continue; }
    if (!Array.isArray(claim.evidenceIds) || !claim.evidenceIds.length) {
      bad('citation-missing', `claim ${i} cites no evidence: “${claim.text.slice(0, 60)}”`);
      continue;
    }
    for (const id of claim.evidenceIds) {
      cited.add(id);
      if (!byId.has(id)) bad('citation-unresolved', `claim ${i} cites unknown evidence “${id}”`);
    }
  }
  for (const ev of ans.evidence) {
    const reg = byId.get(ev.id);
    if (!reg) { bad('citation-unresolved', `evidence “${ev.id}” is not in the registry`); continue; }
    if (!cited.has(ev.id)) bad('citation-orphan', `evidence “${ev.id}” is carried but never cited`);
    for (const f of ['claim', 'value', 'comparison', 'method', 'source', 'sourceHref', 'date', 'coverage', 'caveat'] as const) {
      if ((ev[f] ?? undefined) !== (reg[f] ?? undefined)) {
        bad('evidence-mismatch', `evidence “${ev.id}” field ${f} does not match the registry byte-for-byte`);
      }
    }
  }

  /* figures: declared figures rest on the cited records; printed numerals are carried. */
  const checkFigures = (text: string, figures: string[], ids: string[], where: string) => {
    const blob = ids.map((id) => byId.get(id)).filter((r): r is RegistryRecord => !!r).map(recordBlob).join('\n');
    for (const fig of figures) {
      if (!blob.includes(fig)) bad('figure-not-in-evidence', `${where}: declared figure “${fig}” is not in the cited evidence`);
      else if (!text.includes(fig)) bad('figure-not-printed', `${where}: declared figure “${fig}” is not printed in the text`);
    }
    for (const tok of numericTokens(text)) {
      if (!blob.includes(tok)) bad('figure-not-in-evidence', `${where}: printed figure “${tok}” is not carried by the cited evidence`);
    }
  };
  if (!issues.some((i) => i.code.startsWith('citation'))) {
    ans.claims.forEach((claim, i) => checkFigures(claim.text, claim.figures ?? [], claim.evidenceIds, `claim ${i}`));
    checkFigures(ans.answer, [], [...cited], 'standfirst');
  }

  /* policy: no advice-shaped language, on any site; Tripwire's guard is stricter. */
  issues.push(...policyIssues([ans.answer, ...ans.claims.map((c) => c.text)], ctx.site));

  return issues.length ? { ok: false, issues } : { ok: true };
}

/** A refusal is an outcome too, and it is validated: reason named, message printed, gaps listed. */
export function validateRefusal(raw: unknown, ctx: ValidationContext): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (!raw || typeof raw !== 'object') return { ok: false, issues: [{ code: 'shape', message: 'not an object' }] };
  const r = raw as Partial<AIRefusal>;
  if (r.kind !== 'refusal') issues.push({ code: 'shape', message: 'kind is not "refusal"' });
  if (r.contract !== ANSWER_CONTRACT_VERSION) issues.push({ code: 'shape', message: 'contract version wrong' });
  if (r.site !== ctx.site) issues.push({ code: 'shape', message: `site is not ${ctx.site}` });
  if (!str(r.reason)) issues.push({ code: 'shape', message: 'refusal names no reason' });
  if (!str(r.message)) issues.push({ code: 'shape', message: 'refusal prints no message' });
  if (!Array.isArray(r.missing) || !r.missing.length) issues.push({ code: 'shape', message: 'refusal lists nothing missing' });
  if (str(r.message)) issues.push(...policyIssues([r.message as string], ctx.site));
  return issues.length ? { ok: false, issues } : { ok: true };
}

export function validateOutcome(outcome: AnswerOutcome, ctx: ValidationContext): ValidationResult {
  return outcome?.kind === 'refusal' ? validateRefusal(outcome, ctx) : validateAnswer(outcome, ctx);
}

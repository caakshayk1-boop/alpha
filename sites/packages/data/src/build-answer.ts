/** The deterministic answer builder (blueprint §11 request flow, steps 3–5; DESIGN.md §8.6): the
 *  only producer of contract answers. It stands each answer on a dataset of published figures the
 *  surface supplies (rows of the edition, its dates and floors, its own method and basis words) and
 *  builds the §8.3 evidence records alongside the claims, from the same published strings — so a
 *  claim and its evidence can never drift apart. What the data does not publish, the builder does
 *  not say: a missing figure becomes a named limitation, and a question the data cannot answer at
 *  all becomes the contract's refusal shape. No cause is ever invented for a move: the screen
 *  publishes that a price moved and the close it was measured on, and the why-move answer says
 *  exactly that and states the limit on its face.
 *
 *  Formatting is the family's own (en-IN, one decimal, the U+2212 minus) — the same strings the
 *  surfaces print, because the validator checks figures byte-for-byte against the records. */
import {
  ANSWER_MODEL_VERSION, ANSWER_PROMPT_VERSION, refusal,
  type AIAnswer, type AnswerClaim, type AnswerEvidence, type AnswerOutcome, type AnswerQuery, type AnswerSite,
} from './answer.ts';
import type { RegistryRecord } from './validate-answer.ts';

export interface AnswerRow {
  sym: string;
  name: string;
  price: number | null;
  /** The edition's day move (%), already edition-checked by the surface; null when not published. */
  move: number | null;
  /** The surface's own basis words for the move's close (e.g. its published-price basis). */
  moveBasis: string | null;
  /** The surface-formatted close date the move was measured on. */
  closeLabel: string | null;
  /** True when the surface flags this row's price stale — the why-move refusal says so. */
  stalePrice: boolean;
  score: number | null;
  scoreDelta: number | null;
  rsi: number | null;
  rsiDelta: number | null;
  /** The surface's own RSI state words for the previous and current RSI (its one band vocabulary). */
  rsiBandFrom: string | null;
  rsiBandTo: string | null;
}

export interface AnswerDataset {
  /** The edition's data date (ISO), and the surface's formatted labels for it. */
  asOf: string | null;
  asOfLabel: string | null;
  /** "edition of 4 Dec 2026" — the records' date field. */
  editionLabel: string | null;
  /** The comparison baseline in the surface's words: "the screen of 28 Nov 2026". */
  sinceLabel: string;
  screened: number;
  scorePublished: number;
  /** The surface's stated floors for a counted change (the Review's: 5 points, 5%). */
  scoreFloor: number;
  moveFloor: number;
  scoreMethod: string | null;
  scoreCaveat: string | null;
  rows: AnswerRow[];
  /** The surface's company link builder, for next actions; absent → no next actions. */
  hrefFor?: (sym: string) => string;
}

export interface BuiltAnswer { outcome: AnswerOutcome; records: RegistryRecord[] }

const num1 = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct1 = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;
const signed1 = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num1(Math.abs(v))}`;
const fin = (v: number | null): v is number => typeof v === 'number' && Number.isFinite(v);

const SOURCE = 'Alpha screen';
const SOURCE_HREF = '/about/#screen';

function editionRecord(ds: AnswerDataset): RegistryRecord {
  return {
    id: 'ask-edition',
    claim: `The edition of ${ds.asOfLabel} — what changed in it`,
    value: `${ds.scorePublished} of ${ds.screened} companies carry a published score comparison`,
    comparison: `Against ${ds.sinceLabel}: a score change counts at ${ds.scoreFloor} points or more; a day move counts at ${ds.moveFloor}% or more; an RSI change counts when its state changes.`,
    source: SOURCE, ...(ds.editionLabel ? { date: ds.editionLabel } : {}),
  };
}

function scoreRecord(row: AnswerRow, ds: AnswerDataset): RegistryRecord | null {
  if (!fin(row.score) || !fin(row.scoreDelta)) return null;
  return {
    id: `ask-score-${row.sym}`,
    claim: `Score ${num1(row.score)} of 100 — ${row.name}`,
    value: num1(row.score),
    comparison: `${row.scoreDelta > 0 ? 'Up' : 'Down'} ${num1(Math.abs(row.scoreDelta))} since ${ds.sinceLabel} (was ${num1(row.score - row.scoreDelta)})`,
    ...(ds.scoreMethod ? { method: ds.scoreMethod } : {}),
    source: SOURCE, sourceHref: SOURCE_HREF,
    ...(ds.editionLabel ? { date: ds.editionLabel } : {}),
    ...(ds.scoreCaveat ? { caveat: ds.scoreCaveat } : {}),
  };
}

function moveRecord(row: AnswerRow, ds: AnswerDataset): RegistryRecord | null {
  if (!fin(row.move)) return null;
  return {
    id: `ask-move-${row.sym}`,
    claim: `The day’s move — ${row.name}`,
    value: pct1(row.move),
    comparison: `${row.moveBasis ?? 'Published screen price'}${row.closeLabel ? `, ${row.closeLabel}` : ''}`,
    source: SOURCE, ...(row.closeLabel ? { date: row.closeLabel } : {}),
  };
}

function rsiRecord(row: AnswerRow, ds: AnswerDataset): RegistryRecord | null {
  if (!fin(row.rsi) || !fin(row.rsiDelta) || !row.rsiBandFrom || !row.rsiBandTo || row.rsiBandFrom === row.rsiBandTo) return null;
  return {
    id: `ask-rsi-${row.sym}`,
    claim: `RSI state changed — ${row.name}`,
    value: num1(row.rsi),
    comparison: `${row.rsiBandFrom} → ${row.rsiBandTo} since ${ds.sinceLabel} (RSI was ${num1(row.rsi - row.rsiDelta)}, now ${num1(row.rsi)})`,
    source: SOURCE, sourceHref: SOURCE_HREF,
    ...(ds.editionLabel ? { date: ds.editionLabel } : {}),
  };
}

/** The row's whole published position in one record — the evidence a "nothing crossed" answer
 *  stands on, and the small-move answer's figure source. Null when the row publishes nothing. */
function rowRecord(row: AnswerRow, ds: AnswerDataset): RegistryRecord | null {
  const parts: string[] = [];
  if (fin(row.score) && fin(row.scoreDelta)) parts.push(`score ${signed1(row.scoreDelta)} since ${ds.sinceLabel} (was ${num1(row.score - row.scoreDelta)}, now ${num1(row.score)})`);
  else if (fin(row.score)) parts.push(`score ${num1(row.score)}`);
  if (fin(row.move)) parts.push(`day move ${pct1(row.move)}`);
  if (fin(row.rsi)) parts.push(`RSI ${num1(row.rsi)}${row.rsiBandTo ? ` (${row.rsiBandTo})` : ''}${fin(row.rsiDelta) ? `, was ${num1(row.rsi - row.rsiDelta)}` : ''}`);
  if (!parts.length) return null;
  return {
    id: `ask-row-${row.sym}`,
    claim: `${row.name} — the edition of ${ds.asOfLabel}`,
    value: fin(row.score) ? num1(row.score) : fin(row.move) ? pct1(row.move) : num1(row.rsi as number),
    comparison: parts.join('; '),
    source: SOURCE, ...(ds.editionLabel ? { date: ds.editionLabel } : {}),
  };
}

const asEvidence = (r: RegistryRecord): AnswerEvidence => ({ ...r });

interface Assembly {
  claims: AnswerClaim[];
  records: RegistryRecord[];
  limitations: string[];
  confidence: AIAnswer['confidence'];
  answer: string;
  nextActions: AIAnswer['nextActions'];
}

function finish(site: AnswerSite, query: AnswerQuery, ds: AnswerDataset, a: Assembly): BuiltAnswer {
  const byId = new Map(a.records.map((r) => [r.id, r] as const));
  const cited: AnswerEvidence[] = [];
  const seen = new Set<string>();
  for (const c of a.claims) for (const id of c.evidenceIds) {
    if (!seen.has(id) && byId.has(id)) { seen.add(id); cited.push(asEvidence(byId.get(id)!)); }
  }
  const subject = query.type === 'compare' ? `${query.a}-${query.b}` : query.sym;
  const answer: AIAnswer = {
    kind: 'answer', contract: 1, id: `ans-${query.type}-${subject}-${ds.asOf ?? 'nodate'}`,
    site, query, answer: a.answer, claims: a.claims, evidence: cited,
    coverage: `The edition of ${ds.asOfLabel}, against ${ds.sinceLabel}. Every figure opens its evidence.`,
    limitations: a.limitations, nextActions: a.nextActions,
    asOf: ds.asOf as string, confidence: a.confidence,
    modelVersion: ANSWER_MODEL_VERSION, promptVersion: ANSWER_PROMPT_VERSION,
  };
  return { outcome: answer, records: a.records };
}

const CAUSE_LIMIT = 'The screen publishes the move and the close it was measured on; it does not publish a cause for the move.';

/** The fragments of a row that can be stated as published parts, for quiet-side claims. */
function quietFragments(row: AnswerRow, ds: AnswerDataset): { score?: string; move?: string; rsi?: string } {
  const out: { score?: string; move?: string; rsi?: string } = {};
  if (fin(row.score) && fin(row.scoreDelta) && Math.abs(row.scoreDelta) < ds.scoreFloor)
    out.score = `its score change was ${signed1(row.scoreDelta)}`;
  if (fin(row.move) && Math.abs(row.move) < ds.moveFloor)
    out.move = `its day move was ${pct1(row.move)}`;
  if (fin(row.rsi) && fin(row.rsiDelta) && row.rsiBandFrom && row.rsiBandTo && row.rsiBandFrom === row.rsiBandTo)
    out.rsi = `its RSI state stayed ${row.rsiBandTo}`;
  return out;
}

function missingNotes(row: AnswerRow, ds: AnswerDataset, kinds: ('score' | 'move' | 'rsi')[]): string[] {
  const notes: string[] = [];
  for (const k of kinds) {
    if (k === 'score' && !(fin(row.score) && fin(row.scoreDelta))) notes.push(`The feed publishes no score comparison for ${row.name}, so its score change cannot be stated.`);
    if (k === 'move' && !fin(row.move)) notes.push(`The edition publishes no day move for ${row.name}.`);
    if (k === 'rsi' && !(fin(row.rsi) && fin(row.rsiDelta))) notes.push(`The feed publishes no RSI comparison for ${row.name}, so its RSI change cannot be stated.`);
  }
  return notes;
}

function whatChanged(site: AnswerSite, query: Extract<AnswerQuery, { type: 'what-changed' }>, ds: AnswerDataset, row: AnswerRow): BuiltAnswer {
  const ed = editionRecord(ds);
  const records: RegistryRecord[] = [ed];
  const claims: AnswerClaim[] = [];
  const limitations: string[] = [];
  const kinds: ('score' | 'move' | 'rsi')[] = query.aspect === 'all' ? ['score', 'move', 'rsi'] : [query.aspect === 'move' ? 'move' : query.aspect];
  const rr = rowRecord(row, ds); if (rr) records.push(rr);

  if (kinds.includes('score')) {
    const rec = scoreRecord(row, ds);
    if (rec && Math.abs(row.scoreDelta as number) >= ds.scoreFloor) {
      records.push(rec);
      const d = row.scoreDelta as number;
      claims.push({
        text: `${row.name}’s score ${d > 0 ? 'rose' : 'fell'} ${num1(Math.abs(d))} points to ${num1(row.score as number)} since ${ds.sinceLabel} (was ${num1((row.score as number) - d)}).`,
        evidenceIds: [rec.id], figures: [num1(Math.abs(d)), num1(row.score as number), num1((row.score as number) - d)],
      });
    } else if (rec && query.aspect === 'score') {
      records.push(rec);
      const d = row.scoreDelta as number;
      claims.push({
        text: `${row.name}’s score ${d > 0 ? 'rose' : d < 0 ? 'fell' : 'held'} ${num1(Math.abs(d))} points to ${num1(row.score as number)} since ${ds.sinceLabel} (was ${num1((row.score as number) - d)}) — inside the ${ds.scoreFloor}-point floor the Review counts as a change.`,
        evidenceIds: [rec.id, ed.id], figures: [num1(Math.abs(d)), num1(row.score as number), num1((row.score as number) - d), `${ds.scoreFloor}`],
      });
    }
  }
  if (kinds.includes('move') && fin(row.move) && Math.abs(row.move) >= ds.moveFloor) {
    const rec = moveRecord(row, ds)!; records.push(rec);
    claims.push({
      text: `${row.name} moved ${pct1(row.move)} on the day.`,
      evidenceIds: [rec.id], figures: [pct1(row.move)],
    });
  }
  if (kinds.includes('rsi')) {
    const rec = rsiRecord(row, ds);
    if (rec) {
      records.push(rec);
      claims.push({
        text: `${row.name}’s RSI state changed from ${row.rsiBandFrom} to ${row.rsiBandTo} since ${ds.sinceLabel} (RSI was ${num1((row.rsi as number) - (row.rsiDelta as number))}, now ${num1(row.rsi as number)}).`,
        evidenceIds: [rec.id], figures: [num1((row.rsi as number) - (row.rsiDelta as number)), num1(row.rsi as number)],
      });
    } else if (query.aspect === 'rsi' && fin(row.rsi) && fin(row.rsiDelta) && row.rsiBandFrom && row.rsiBandTo && rr) {
      claims.push({
        text: `${row.name}’s RSI state stayed ${row.rsiBandTo} since ${ds.sinceLabel} (RSI was ${num1(row.rsi - row.rsiDelta)}, now ${num1(row.rsi)}).`,
        evidenceIds: [rr.id, ed.id], figures: [num1(row.rsi - row.rsiDelta), num1(row.rsi)],
      });
    }
  }

  /* The quiet side, shared by both paths below: the requested kinds that did not cross, each
   * fragment paired with the figure it prints — declared figures are exactly the printed ones. */
  const frags = quietFragments(row, ds);
  const quietParts = kinds
    .map((k) => ({ frag: frags[k], fig: k === 'score' && fin(row.scoreDelta) ? signed1(row.scoreDelta) : k === 'move' && fin(row.move) ? pct1(row.move) : null }))
    .filter((p): p is { frag: string; fig: string | null } => !!p.frag);
  const quietClaim = (lead: string, tail = ''): AnswerClaim => ({
    text: `${lead}${quietParts.map((p) => p.frag).join('; ')}.${tail}`,
    evidenceIds: [rr!.id, ed.id],
    figures: quietParts.map((p) => p.fig).filter((s): s is string => !!s),
  });

  if (!claims.length) {
    /* Nothing crossed: the answer is the quiet itself, stood on the row's published parts. */
    if (!quietParts.length || !rr) {
      return {
        outcome: refusal(site, 'not-published',
          `The edition publishes no comparison for ${row.name} against ${ds.sinceLabel}, so what changed in it cannot be stated from this page.`,
          [`a published comparison for ${row.name}`], ds.asOf, query),
        records,
      };
    }
    claims.push(quietClaim(`Since ${ds.sinceLabel}, ${row.name}: `, ' None of it crossed the edition’s floors.'));
    limitations.push(...missingNotes(row, ds, kinds));
  } else if (query.aspect === 'all') {
    if (quietParts.length && rr) claims.push(quietClaim('Nothing else crossed: '));
    limitations.push(...missingNotes(row, ds, kinds));
  } else {
    limitations.push(...missingNotes(row, ds, kinds));
  }
  if (ds.scoreCaveat && claims.some((c) => c.evidenceIds.some((id) => id.startsWith('ask-score-')))) limitations.push(ds.scoreCaveat);

  return finish(site, query, ds, {
    claims, records, limitations, confidence: 'high',
    answer: `What changed in ${row.name} in the edition of ${ds.asOfLabel}.`,
    nextActions: ds.hrefFor ? [{ label: `Open the ${row.name} page`, href: ds.hrefFor(row.sym) }] : [],
  });
}

function whyMove(site: AnswerSite, query: Extract<AnswerQuery, { type: 'why-move' }>, ds: AnswerDataset, row: AnswerRow): BuiltAnswer {
  const ed = editionRecord(ds);
  if (!fin(row.move)) {
    return {
      outcome: refusal(site, 'not-published',
        row.stalePrice
          ? `The edition flags ${row.name}’s price stale and publishes no day move for it, so why it moved cannot be answered from this page.`
          : `The edition does not publish a day move for ${row.name} — its price was not measured on the edition’s close — so why it moved cannot be answered from this page.`,
        [`a published day move for ${row.name}`], ds.asOf, query),
      records: [ed],
    };
  }
  const records: RegistryRecord[] = [ed];
  const nextActions = ds.hrefFor ? [{ label: `Open the ${row.name} page`, href: ds.hrefFor(row.sym) }] : [];
  if (Math.abs(row.move) >= ds.moveFloor) {
    const rec = moveRecord(row, ds)!; records.push(rec);
    return finish(site, query, ds, {
      claims: [{
        text: `${row.name} moved ${pct1(row.move)} on the day${row.closeLabel ? `, measured on the close of ${row.closeLabel}` : ''}.`,
        evidenceIds: [rec.id], figures: [pct1(row.move)],
      }],
      records, limitations: [CAUSE_LIMIT], confidence: 'medium',
      answer: `${row.name} moved ${pct1(row.move)} on the day of the edition of ${ds.asOfLabel}.`,
      nextActions,
    });
  }
  const rr = rowRecord(row, ds)!; records.push(rr);
  return finish(site, query, ds, {
    claims: [{
      text: `${row.name}’s day move was ${pct1(row.move)}, inside the edition’s ${ds.moveFloor}% floor for the day’s big moves.`,
      evidenceIds: [rr.id, ed.id], figures: [pct1(row.move), `${ds.moveFloor}%`],
    }],
    records, limitations: [CAUSE_LIMIT], confidence: 'high',
    answer: `${row.name} moved ${pct1(row.move)} on the day of the edition of ${ds.asOfLabel} — a small move the edition does not list.`,
    nextActions,
  });
}

function compare(site: AnswerSite, query: Extract<AnswerQuery, { type: 'compare' }>, ds: AnswerDataset, ra: AnswerRow, rb: AnswerRow): BuiltAnswer {
  const ed = editionRecord(ds);
  const records: RegistryRecord[] = [ed];
  const cmpRecord = (row: AnswerRow): RegistryRecord | null => {
    const parts: string[] = [];
    if (fin(row.score) && fin(row.scoreDelta)) parts.push(`${row.scoreDelta > 0 ? 'Up' : 'Down'} ${num1(Math.abs(row.scoreDelta))} since ${ds.sinceLabel} (was ${num1(row.score - row.scoreDelta)})`);
    if (fin(row.rsi)) parts.push(`RSI ${num1(row.rsi)}${row.rsiBandTo ? ` (${row.rsiBandTo})` : ''}`);
    if (fin(row.move)) parts.push(`day move ${pct1(row.move)}`);
    if (!parts.length) return null;
    return {
      id: `ask-cmp-${row.sym}`,
      claim: fin(row.score) ? `Score ${num1(row.score)} of 100 — ${row.name}` : `${row.name} — the edition of ${ds.asOfLabel}`,
      value: fin(row.score) ? num1(row.score) : fin(row.rsi) ? num1(row.rsi) : pct1(row.move as number),
      comparison: parts.join('; '),
      ...(fin(row.score) && ds.scoreMethod ? { method: ds.scoreMethod } : {}),
      source: SOURCE, sourceHref: SOURCE_HREF,
      ...(ds.editionLabel ? { date: ds.editionLabel } : {}),
      ...(fin(row.score) && ds.scoreCaveat ? { caveat: ds.scoreCaveat } : {}),
    };
  };
  const ca = cmpRecord(ra), cb = cmpRecord(rb);
  if (!ca || !cb) {
    const missing = [!ca ? ra.name : null, !cb ? rb.name : null].filter((s): s is string => !!s);
    return {
      outcome: refusal(site, 'not-published',
        `The edition publishes nothing to compare for ${missing.join(' and ')} in the edition of ${ds.asOfLabel}, so the comparison cannot be made from this page.`,
        missing.map((n) => `published figures for ${n}`), ds.asOf, query),
      records,
    };
  }
  records.push(ca, cb);
  const claims: AnswerClaim[] = [];
  const limitations: string[] = [];
  if (fin(ra.score) && fin(rb.score)) {
    claims.push({
      text: `${ra.name}’s score is ${num1(ra.score)} against ${rb.name}’s ${num1(rb.score)} in the edition of ${ds.asOfLabel}.`,
      evidenceIds: [ca.id, cb.id], figures: [num1(ra.score), num1(rb.score)],
    });
  }
  const changeParts: string[] = [];
  const changeFigs: string[] = [];
  for (const row of [ra, rb]) {
    if (fin(row.score) && fin(row.scoreDelta) && Math.abs(row.scoreDelta) >= ds.scoreFloor) {
      changeParts.push(`${row.name}’s score ${row.scoreDelta > 0 ? 'rose' : 'fell'} ${num1(Math.abs(row.scoreDelta))} points`);
      changeFigs.push(num1(Math.abs(row.scoreDelta)));
    }
  }
  if (changeParts.length) {
    claims.push({ text: `Since ${ds.sinceLabel}, ${changeParts.join(' and ')}.`, evidenceIds: [ca.id, cb.id], figures: changeFigs });
  }
  const stateParts: string[] = [];
  const stateFigs: string[] = [];
  for (const row of [ra, rb]) {
    const bits: string[] = [];
    if (fin(row.rsi)) { bits.push(`RSI ${num1(row.rsi)}${row.rsiBandTo ? ` (${row.rsiBandTo})` : ''}`); stateFigs.push(num1(row.rsi)); }
    if (fin(row.move)) { bits.push(`day move ${pct1(row.move)}`); stateFigs.push(pct1(row.move)); }
    if (bits.length) stateParts.push(`${row.name}: ${bits.join(', ')}`);
  }
  if (stateParts.length) claims.push({ text: `${stateParts.join('. ')}.`, evidenceIds: [ca.id, cb.id], figures: stateFigs });
  if (!claims.length) {
    return {
      outcome: refusal(site, 'no-evidence', `Nothing the edition publishes for ${ra.name} and ${rb.name} can be stood side by side.`,
        [`comparable published figures for ${ra.name} and ${rb.name}`], ds.asOf, query),
      records,
    };
  }
  if (!(fin(ra.score) && fin(rb.score))) limitations.push('The edition publishes a score for only one of the two, so no score comparison is stated.');
  limitations.push(...missingNotes(ra, ds, ['score', 'move', 'rsi']), ...missingNotes(rb, ds, ['score', 'move', 'rsi']));
  if (ds.scoreCaveat && fin(ra.score) && fin(rb.score)) limitations.push(ds.scoreCaveat);
  return finish(site, query, ds, {
    claims, records, limitations, confidence: 'high',
    answer: `Comparing ${ra.name} and ${rb.name} in the edition of ${ds.asOfLabel}.`,
    nextActions: ds.hrefFor ? [
      { label: `Open the ${ra.name} page`, href: ds.hrefFor(ra.sym) },
      { label: `Open the ${rb.name} page`, href: ds.hrefFor(rb.sym) },
    ] : [],
  });
}

/** Build the answer (or the refusal) for one parsed query over one dataset. Total: every query
 *  produces an outcome, and every answer it produces passes validateAnswer against the records it
 *  returns — the surface still runs the validator itself before rendering; the gate is not trusted
 *  to this module's say-so. */
export function buildAnswer(site: AnswerSite, query: AnswerQuery, ds: AnswerDataset): BuiltAnswer {
  if (!ds.asOf || !ds.asOfLabel) {
    return {
      outcome: refusal(site, 'not-published', 'The edition itself is not published here, so no question can be answered from it.', ['the edition'], null, query),
      records: [],
    };
  }
  const bySym = new Map(ds.rows.map((r) => [r.sym, r] as const));
  if (query.type === 'compare') {
    const ra = bySym.get(query.a), rb = bySym.get(query.b);
    if (!ra || !rb) {
      const missing = [!ra ? query.a : null, !rb ? query.b : null].filter((s): s is string => !!s);
      return {
        outcome: refusal(site, 'unknown-company', `${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} not in the edition of ${ds.asOfLabel}.`,
          missing.map((s) => `the company ${s} in the edition`), ds.asOf, query),
        records: [editionRecord(ds)],
      };
    }
    return compare(site, query, ds, ra, rb);
  }
  const row = bySym.get(query.sym);
  if (!row) {
    return {
      outcome: refusal(site, 'unknown-company', `${query.sym} is not in the edition of ${ds.asOfLabel}.`,
        [`the company ${query.sym} in the edition`], ds.asOf, query),
      records: [editionRecord(ds)],
    };
  }
  return query.type === 'why-move' ? whyMove(site, query, ds, row) : whatChanged(site, query, ds, row);
}

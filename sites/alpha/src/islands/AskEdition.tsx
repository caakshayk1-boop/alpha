import { useEffect, useRef, useState } from 'react';
import {
  buildAnswer, parseQuestion, refusal, validateOutcome,
  type AnswerDataset, type AnswerOutcome, type AnswerRow,
} from '@askakshay/data';
import { rsiBand, SCORE_FLOOR, MOVE_FLOOR } from '../lib/changes.ts';
import { screenPriceBasisWord } from '../lib/screener-price.ts';
import { companyHref, longDate } from '../lib/format.ts';
import { registerEvidenceRecords } from '@askakshay/ui/components/evidence-drawer.mjs';

/** Ask the edition (blueprint Phase 3, DESIGN.md §8.6): the answer contract's reference surface.
 *  A question in one of the three shapes the parser knows — what changed in a company, why a
 *  company moved, compare two companies — is answered by the deterministic builder over the same
 *  lite feed the Desk reads, and the answer is rendered only after the citation validator passes
 *  it against the very evidence records it cites (registered into this page's one Evidence
 *  Drawer, so every figure opens its evidence like the rest of the page). A question the edition
 *  cannot answer renders the contract's refusal: what it cannot answer, why, and what is missing.
 *  Everything runs in this browser over published data; nothing is sent anywhere. A question in
 *  no known shape falls back to the site's ordinary search, which is untouched. */

type LiteRow = readonly unknown[];
type Lite = { as_of: string | null; rows: LiteRow[] };
interface Props { asOf: string | null; comparedWith: string | null; scoreMethod: string | null; scoreCaveat: string }

const fin = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function EvBtn({ id, label }: { id: string; label: string }) {
  return (
    <button type="button" className="evidence-open" data-evidence-open={id} aria-expanded="false" aria-label={label}>
      <span className="evidence-open-glyph" aria-hidden="true">?</span>
    </button>
  );
}

export default function AskEdition({ asOf, comparedWith, scoreMethod, scoreCaveat }: Props) {
  const [lite, setLite] = useState<Lite | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [q, setQ] = useState('');
  const [outcome, setOutcome] = useState<AnswerOutcome | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await fetch('/data/screen-lite.json');
        if (!r.ok) throw new Error('lite unavailable');
        const j = (await r.json()) as Lite;
        if (live) { setLite(j); setFailed(false); }
      } catch { if (live) { setLite(null); setFailed(true); } }
    })();
    return () => { live = false; };
  }, [attempt]);

  useEffect(() => { if (outcome) headRef.current?.focus(); }, [outcome]);

  const editionDate = lite?.as_of ?? asOf;
  const dataset = (): AnswerDataset | null => {
    if (!lite || !editionDate) return null;
    const rows: AnswerRow[] = lite.rows.map((r) => {
      const score = fin(r[9]), sd = fin(r[20]), rsi = fin(r[21]), rd = fin(r[22]);
      const close = typeof r[11] === 'string' ? r[11] : null;
      return {
        sym: String(r[0]), name: String(r[1] ?? r[0]),
        price: fin(r[4]), move: fin(r[5]),
        moveBasis: screenPriceBasisWord(close, editionDate, r[12] === true),
        closeLabel: close ? longDate(close) : null,
        stalePrice: r[12] === true,
        score, scoreDelta: sd, rsi, rsiDelta: rd,
        rsiBandFrom: rsi !== null && rd !== null ? rsiBand(rsi - rd) : null,
        rsiBandTo: rsi !== null ? rsiBand(rsi) : null,
      };
    });
    return {
      asOf: editionDate, asOfLabel: longDate(editionDate), editionLabel: `edition of ${longDate(editionDate)}`,
      sinceLabel: comparedWith ? `the screen of ${longDate(comparedWith)}` : 'the previous screen',
      screened: rows.length,
      scorePublished: lite.rows.filter((r) => fin(r[20]) !== null).length,
      scoreFloor: SCORE_FLOOR, moveFloor: MOVE_FLOOR,
      scoreMethod, scoreCaveat, rows, hrefFor: companyHref,
    };
  };

  const ask = (raw: string) => {
    const ds = dataset();
    if (!ds) return;
    const text = raw.trim();
    if (!text) return;
    const universe = ds.rows.map((r) => ({ sym: r.sym, name: r.name }));
    const parsed = parseQuestion(text, universe);
    if (!parsed.ok) {
      const asOfLabel = ds.asOfLabel;
      setOutcome(parsed.reason === 'unknown-company'
        ? refusal('alpha', 'unknown-company', `“${parsed.entity}” is not a company in the edition of ${asOfLabel}.`, [`the company ${parsed.entity} in the edition`], ds.asOf)
        : parsed.reason === 'ambiguous-company'
          ? refusal('alpha', 'ambiguous-company', `“${parsed.entity}” matches more than one company in the edition: ${(parsed.candidates ?? []).join(', ')}. Ask again with the symbol to be exact.`, ['one company named exactly'], ds.asOf)
          : refusal('alpha', 'unparseable', 'That is not a question this page can answer from the edition. Ask what changed in a company, why a company moved, or compare two companies — or use Search (⌘K) for companies and pages, exactly as before.', ['a question in one of the three shapes the edition can answer'], ds.asOf));
      return;
    }
    const built = buildAnswer('alpha', parsed.query, ds);
    const verdict = validateOutcome(built.outcome, { site: 'alpha', dataAsOf: ds.asOf, registry: built.records });
    if (!verdict.ok) {
      setOutcome(refusal('alpha', 'invalid', 'That answer could not be checked against the edition’s published evidence, so it is not shown.', ['an answer that passes the evidence check'], ds.asOf, parsed.query));
      return;
    }
    if (built.outcome.kind === 'answer') {
      const root = document.querySelector('[data-evidence-root]');
      if (root) registerEvidenceRecords(root, built.records);
    }
    setOutcome(built.outcome);
  };

  /* Example questions name this edition's own biggest published changes — real questions the
   * edition can answer, never canned text about companies it does not carry. */
  const examples: string[] = [];
  if (lite) {
    const byAbs = (idx: number) => [...lite.rows].filter((r) => fin(r[idx]) !== null && Math.abs(fin(r[idx]) as number) >= 5)
      .sort((a, b) => Math.abs(fin(b[idx]) as number) - Math.abs(fin(a[idx]) as number));
    const topScore = byAbs(20)[0];
    const topMove = byAbs(5)[0];
    const topTwo = [...lite.rows].filter((r) => fin(r[9]) !== null).sort((a, b) => (fin(b[9]) as number) - (fin(a[9]) as number)).slice(0, 2);
    if (topScore) examples.push(`What changed in ${String(topScore[0])}?`);
    if (topMove) examples.push(`Why did ${String(topMove[0])} move?`);
    if (topTwo.length === 2) examples.push(`Compare ${String(topTwo[0][0])} and ${String(topTwo[1][0])}`);
  }

  return (
    <section className="panel rv-panel ask-panel" aria-label="Ask the edition">
      <header><h2 className="t-heading">Ask the edition</h2><span className="asof">{editionDate ? `Edition of ${longDate(editionDate)}` : ''}</span></header>
      <div className="pad ask-body">
        <p className="ask-note">Ask about this edition in plain words: what changed in a company, why a company moved, or compare two companies. Every answer is built only from the figures this page publishes and is checked against their evidence before it is shown — a question the edition cannot answer is refused, not guessed. Nothing you type leaves this browser.</p>
        {failed ? (
          <>
            <p>The latest screen could not be loaded, so questions cannot be answered. Nothing else on this page is affected.</p>
            <p><button type="button" className="btn" onClick={() => setAttempt((a) => a + 1)}>Try again</button></p>
          </>
        ) : !lite ? (
          <p aria-busy="true" className="asof">Reading the edition.</p>
        ) : (
          <>
            <form className="ask-form" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
              <label className="sr" htmlFor="ask-edition-input">Ask the edition a question</label>
              <input id="ask-edition-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What changed in a company?" autoComplete="off" />
              <button type="submit" className="btn" disabled={!q.trim()}>Ask</button>
            </form>
            {examples.length > 0 && (
              <div className="ask-examples"><span>Try:</span>{examples.map((ex) => (
                <button key={ex} type="button" className="ask-chip" onClick={() => { setQ(ex); ask(ex); }}>{ex}</button>
              ))}</div>
            )}
          </>
        )}
        <div aria-live="polite">
          {outcome?.kind === 'answer' && (
            <div className="ask-answer">
              <h3 className="ask-h" tabIndex={-1} ref={headRef}>{outcome.answer}</h3>
              <ul className="ask-claims" role="list">
                {outcome.claims.map((c, i) => (
                  <li key={i}>
                    <span>{c.text}</span>
                    <span className="ask-ev">{c.evidenceIds.map((id) => <EvBtn key={id} id={id} label={`Evidence for this claim`} />)}</span>
                  </li>
                ))}
              </ul>
              {outcome.limitations.length > 0 && (
                <div>
                  <h4 className="rv-h3">Worth knowing</h4>
                  <ul className="ask-limits">{outcome.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul>
                </div>
              )}
              <p className="asof">{outcome.coverage} Checked against the published evidence before it was shown.</p>
              {outcome.nextActions.length > 0 && (
                <p className="ask-actions">{outcome.nextActions.map((a) => <a key={a.href} className="btn" href={a.href}>{a.label}</a>)}</p>
              )}
            </div>
          )}
          {outcome?.kind === 'refusal' && (
            <div className="ask-refusal">
              <h3 className="ask-h" tabIndex={-1} ref={headRef}>Not answered</h3>
              <p>{outcome.message}</p>
              <p className="asof">Missing: {outcome.missing.join('; ')}{outcome.asOf ? ` · Searched the edition of ${longDate(outcome.asOf)}` : ''}.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

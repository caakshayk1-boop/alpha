import { useEffect, useRef, useState } from 'react';
import { readDesk } from '../lib/desk/store.ts';
import type { DeskState } from '../lib/desk/backup.ts';
import { reviewDue } from '../lib/desk/journal.ts';
import { parseCondition, check } from '../lib/desk/conditions.ts';
import { liteChanges, type LiteChange } from '../lib/changes.ts';
import { INBOX_SEEN_KEY, parseBaseline, baselineOf, figureOf, diffVisit, missingFigures, type SeenBaseline, type VisitChange } from '../lib/inbox-seen.ts';
import { companyHref, longDate } from '../lib/format.ts';
import { screenPriceBasisWord } from '../lib/screener-price.ts';
import { readStored, saveVerified } from '@askakshay/ui/storage';
import { registerEvidenceRecords, openEvidence } from '@askakshay/ui/components/evidence-drawer.mjs';
import { evidenceIdFromUrl } from '@askakshay/ui/evidence';

/** The Review's personal layer (blueprint §8 Review Mode, §7 W-02 + A-02): what changed in the names
 *  THIS visitor follows, and which of them ask to be looked at first. Everything is read from the
 *  Desk's own keys in this browser (nothing is sent anywhere) and from the same lite feed the Desk
 *  reads, extended with the screen's published change columns — so a change named here is the change
 *  the screen-wide inbox below names, never a second computation. Two baselines, each stated on its
 *  face: the edition comparison the feed itself declares, and the visitor's last visit, stored by
 *  lib/inbox-seen.ts on the family's last-visit pattern (first visit: tracking starts, no comparison
 *  is claimed). Evidence buttons hand their records to the page's one Evidence Drawer — the records
 *  are built from the very strings the rows print, so the drawer can never say more than the row. */

type LiteRow = readonly unknown[];
type Lite = { as_of: string | null; rows: LiteRow[] };
interface Props { asOf: string | null; comparedWith: string | null; scoreMethod: string | null; scoreCaveat: string }
interface Model {
  desk: DeskState;
  lite: Lite | null;
  prev: SeenBaseline | null;
  baselineKept: boolean;
  visit: Map<string, VisitChange[]>;
  missing: Map<string, string[]>;
  met: Map<string, string[]>;
}

const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const num1 = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct1 = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;

function EvBtn({ id, label }: { id: string; label: string }) {
  return (
    <button type="button" className="evidence-open" data-evidence-open={id} aria-expanded="false" aria-label={label}>
      <span className="evidence-open-glyph" aria-hidden="true">?</span>
    </button>
  );
}

export default function ReviewDesk({ asOf, comparedWith, scoreMethod, scoreCaveat }: Props) {
  const [model, setModel] = useState<Model | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const savedRef = useRef(false);
  const registeredRef = useRef(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const desk = readDesk();
      let lite: Lite | null = null;
      try { const r = await fetch('/data/screen-lite.json'); if (r.ok) lite = (await r.json()) as Lite; } catch { /* lite stays null: the error state offers a retry */ }
      if (!live) return;
      if (!lite) { setFailed(true); setModel(null); return; }
      setFailed(false);
      const by = new Map(lite.rows.map((r) => [String(r[0]), r] as const));
      /* The last-visit baseline: read BEFORE anything replaces it, diff, then (once per page load)
       * store today's figures as the new baseline — the record-seen order of operations. */
      const prev = parseBaseline(readStored(INBOX_SEEN_KEY));
      const visit = new Map<string, VisitChange[]>(); const missing = new Map<string, string[]>();
      if (prev) {
        for (const sym of desk.watchlist) {
          const before = prev.snaps[sym]; const row = by.get(sym);
          if (!before || !row) continue;
          const d = diffVisit(before, figureOf(row)); if (d.length) visit.set(sym, d);
          const m = missingFigures(before, figureOf(row)); if (m.length) missing.set(sym, m);
        }
      }
      let baselineKept = true;
      if (!savedRef.current && desk.watchlist.length) {
        savedRef.current = true;
        const rows = desk.watchlist.map((s) => by.get(s)).filter((r): r is LiteRow => !!r);
        baselineKept = saveVerified(INBOX_SEEN_KEY, JSON.stringify(baselineOf(rows, lite.as_of, new Date().toISOString())));
      }
      /* Checkpoints that name a followed company, checked the Desk's own way — only fetched when
       * the visitor keeps conditions at all (the Checks tab's pattern). */
      const met = new Map<string, string[]>();
      if (desk.conditions.length) {
        try {
          const r = await fetch('/data/screen.json'); const j = r.ok ? ((await r.json()) as { rows?: unknown[] }) : null;
          if (j?.rows) {
            for (const raw of desk.conditions) {
              const c = parseCondition(raw); if ('message' in c) continue;
              for (const res of check(c, j.rows as never, desk.watchlist)) {
                if (res.met === true) met.set(res.sym, [...(met.get(res.sym) ?? []), raw]);
              }
            }
          }
        } catch { /* checkpoints simply contribute no reasons this visit */ }
      }
      if (live) setModel({ desk, lite, prev, baselineKept, visit, missing, met });
    })();
    return () => { live = false; };
  }, [attempt]);

  const since = comparedWith ? `the screen of ${longDate(comparedWith)}` : null;
  const by = new Map((model?.lite?.rows ?? []).map((r) => [String(r[0]), r] as const));
  const edition = new Map<string, LiteChange[]>();
  if (model) for (const sym of model.desk.watchlist) { const r = by.get(sym); if (r) { const c = liteChanges(r, since); if (c.length) edition.set(sym, c); } }

  /* The evidence records for everything the personal layer prints, registered with the page's
   * drawer once the model exists; a shared link naming one of them then opens it, without
   * stealing focus — the drawer's own restore semantics. */
  useEffect(() => {
    if (!model || registeredRef.current) return;
    const root = document.querySelector('[data-evidence-root]');
    if (!root) return;
    const recs: Record<string, unknown>[] = [];
    const date = asOf ? `edition of ${longDate(asOf)}` : undefined;
    for (const [sym, changes] of edition) {
      const row = by.get(sym)!; const name = String(row[1] ?? sym);
      for (const c of changes) {
        if (c.kind === 'score') {
          const comp = row[9] as number, dc = row[20] as number;
          recs.push({ id: `yours-score-${sym}`, claim: `Score ${num1(comp)} of 100 — ${name}`, value: num1(comp),
            comparison: `${dc > 0 ? 'Up' : 'Down'} ${num1(Math.abs(dc))} since ${since ?? 'the previous screen'} (was ${num1(comp - dc)})`,
            ...(scoreMethod ? { method: scoreMethod } : {}), source: 'Alpha screen', sourceHref: '/about/#screen', ...(date ? { date } : {}), caveat: scoreCaveat });
        } else if (c.kind === 'move') {
          const close = typeof row[11] === 'string' ? row[11] : null;
          recs.push({ id: `yours-move-${sym}`, claim: `The day’s move — ${name}`, value: pct1(row[5] as number),
            comparison: `${screenPriceBasisWord(close, asOf, row[12] === true)}${close ? `, ${longDate(close)}` : ''}`, source: 'Alpha screen', ...(close ? { date: longDate(close) } : {}) });
        } else {
          const rsi = row[21] as number, dr = row[22] as number;
          recs.push({ id: `yours-rsi-${sym}`, claim: `RSI state changed — ${name}`, value: num1(rsi),
            comparison: `${c.text.replace(/^RSI state /, '').replace(/\(.*/, '').trim()} since ${since ?? 'the previous screen'} (RSI was ${num1(rsi - dr)})`,
            source: 'Alpha screen', ...(date ? { date } : {}) });
        }
      }
    }
    for (const [sym, changes] of model.visit) {
      const row = by.get(sym); const name = row ? String(row[1] ?? sym) : sym;
      recs.push({ id: `visit-${sym}`, claim: `Since your last visit — ${name}`,
        value: changes.map((c) => `${c.field} ${c.to}`).join('; '),
        comparison: `At your last visit (${model.prev ? longDate(model.prev.at.slice(0, 10)) : ''}): ${changes.map((c) => `${c.field.toLowerCase()} ${c.from}`).join('; ')}`,
        source: 'Alpha screen', ...(date ? { date } : {}),
        caveat: 'Compared with the figures this browser stored at your last visit to this page. Only the price, score, RSI and data date are stored, and only for the names you follow.' });
    }
    if (!recs.length) return;
    registerEvidenceRecords(root, recs);
    registeredRef.current = true;
    const want = evidenceIdFromUrl(location.href);
    if (want && recs.some((r) => r.id === want)) openEvidence(root, want, { focus: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);

  if (failed) {
    return (
      <>
        <section className="panel pad rv-panel" aria-label="Changes in your names">
          <h2 className="t-heading">Your names</h2>
          <p>The latest screen could not be loaded, so your names were not checked. Nothing about your Desk changed.</p>
          <button type="button" className="btn" onClick={() => setAttempt((a) => a + 1)}>Try again</button>
        </section>
        <section className="panel pad rv-panel" aria-label="Research queue">
          <h2 className="t-heading">Research queue</h2>
          <p>The queue waits on the same screen; it will build when the screen loads.</p>
        </section>
      </>
    );
  }
  if (!model) {
    return (
      <>
        <section className="panel pad rv-panel" aria-busy="true" aria-label="Changes in your names"><h2 className="t-heading">Your names</h2><p className="asof">Reading your names.</p></section>
        <section className="panel pad rv-panel" aria-busy="true" aria-label="Research queue"><h2 className="t-heading">Research queue</h2><p className="asof">Building your queue.</p></section>
      </>
    );
  }

  const { desk, prev } = model;
  const t = today();
  const nameOf = (sym: string) => { const r = by.get(sym); return r ? String(r[1] ?? sym) : sym; };

  /* ── the queue: followed names ranked by reason to inspect (A-02). The order is stated on the
   *    panel; a name with no reason is counted, not listed. */
  type Reason = { rank: number; text: string };
  const queue: { sym: string; reasons: Reason[]; lastChange: string | null; strength: number }[] = [];
  for (const sym of desk.watchlist) {
    const reasons: Reason[] = [];
    for (const e of desk.journal.filter((x) => x.sym === sym && reviewDue(x, t))) reasons.push({ rank: 1, text: `a decision’s review date has arrived (${longDate(e.reviewBy)})` });
    for (const c of desk.cards.filter((x) => x.companies.some((y) => y.sym === sym) && x.decision?.reviewOn && x.decision.reviewOn <= t)) reasons.push({ rank: 1, text: `you set a look-again date of ${longDate(c.decision!.reviewOn)} on a note` });
    const vc = model.visit.get(sym); if (vc?.length) reasons.push({ rank: 2, text: `changed since your last visit: ${vc.map((c) => `${c.field.toLowerCase()} ${c.from} → ${c.to}`).join('; ')}` });
    const ec = edition.get(sym); if (ec?.length) reasons.push({ rank: 3, text: `changed in this edition: ${[...ec].sort((a, b) => b.strength - a.strength)[0].text}` });
    for (const raw of model.met.get(sym) ?? []) reasons.push({ rank: 4, text: `a checkpoint you set is met: ${raw}` });
    const row = by.get(sym); const next = row && typeof row[19] === 'string' ? row[19] : null;
    if (next && next >= t && next <= new Date(Date.now() + 5.5 * 3600e3 + 7 * 864e5).toISOString().slice(0, 10)) reasons.push({ rank: 5, text: `results are due ${longDate(next)}` });
    for (const c of desk.cards.filter((x) => x.companies.some((y) => y.sym === sym) && !x.decision?.reviewOn && (t.slice(0, 10) > c.createdAt.slice(0, 10)) && (Date.parse(t) - Date.parse(c.createdAt.slice(0, 10))) / 864e5 > 30)) reasons.push({ rank: 6, text: `your note from ${longDate(c.createdAt.slice(0, 10))} has no look-again date` });
    if (reasons.length) {
      reasons.sort((a, b) => a.rank - b.rank);
      queue.push({ sym, reasons, lastChange: ec?.length ? [...ec].sort((a, b) => b.strength - a.strength)[0].text : vc?.length ? vc.map((c) => `${c.field.toLowerCase()} ${c.from} → ${c.to}`).join('; ') : null, strength: ec?.length ? Math.max(...ec.map((c) => c.strength)) : 0 });
    }
  }
  queue.sort((a, b) => (a.reasons[0].rank - b.reasons[0].rank) || (b.strength - a.strength) || (a.sym < b.sym ? -1 : 1));
  const shownQueue = queue.slice(0, 20);

  return (
    <>
      <section className="panel rv-panel" aria-label="Changes in your names">
        <header><h2 className="t-heading">Your names</h2><span className="asof">{asOf ? `Close of ${longDate(asOf)}` : ''}</span></header>
        {!desk.watchlist.length ? (
          <div className="pad">
            <p>You follow no companies yet, so there is nothing personal to check. Follow a company from its page — the star on its dossier, or the Follow button — and from then on this section names what changed in it: a score move of 5 points or more, a day move of 5% or more, an RSI state change.</p>
            <a className="btn" href="/screen/">Find companies to follow</a>
          </div>
        ) : (
          <>
            {edition.size ? (
              <ul className="rows" role="list">
                {[...edition.entries()].map(([sym, changes]) => (
                  <li key={sym} className="frow rv-row">
                    <a href={companyHref(sym)}><b>{sym}</b><small>{nameOf(sym)}</small></a>
                    <ul className="rv-changes" role="list">
                      {changes.map((c) => (
                        <li key={c.kind}><span>{c.text}</span><EvBtn id={`yours-${c.kind}-${sym}`} label={`Evidence for the ${c.kind} change in ${sym}`} /></li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pad">Nothing changed in your names in this edition: none of the {desk.watchlist.length} {desk.watchlist.length === 1 ? 'company' : 'companies'} you follow moved its score by 5 points or more, moved 5% or more on the day, or changed RSI state{since ? <> since {since}</> : ''}.</p>
            )}
            {desk.watchlist.some((s) => !by.has(s)) && (
              <p className="pad asof">Not in the current screen, so nothing can be compared for: {desk.watchlist.filter((s) => !by.has(s)).join(', ')}.</p>
            )}
            <div className="rv-visit">
              <h3 className="rv-h3">Since your last visit</h3>
              {!prev ? (
                <p>{model.baselineKept
                  ? 'Tracking starts with this visit: the figures this screen publishes for your names were saved in this browser as your baseline, and from your next visit this section names what moved against them. A change is only ever reported against a stored baseline — nothing is reconstructed.'
                  : 'This browser is not keeping a baseline (storage is blocked or full), so changes since a last visit cannot be shown. The edition changes above are unaffected.'}</p>
              ) : model.visit.size || model.missing.size ? (
                <ul className="rows" role="list">
                  {desk.watchlist.filter((s) => model.visit.has(s) || model.missing.has(s)).map((sym) => (
                    <li key={sym} className="frow rv-row">
                      <a href={companyHref(sym)}><b>{sym}</b><small>{nameOf(sym)}</small></a>
                      <span className="rv-visit-lines">
                        {model.visit.get(sym)?.map((c) => <span key={c.field}>{c.field} {c.from} → {c.to}</span>)}
                        {model.missing.get(sym)?.length ? <span>Not available now: {model.missing.get(sym)!.join(', ')}</span> : null}
                      </span>
                      {model.visit.has(sym) && <EvBtn id={`visit-${sym}`} label={`Evidence for what changed in ${sym} since your last visit`} />}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Nothing in your names moved against the baseline from your last visit ({longDate(prev.at.slice(0, 10))}{prev.edition ? <>, when the screen was the edition of {longDate(prev.edition)}</> : ''}): no price move beyond a fraction of a percent, no score move of 5 points or more, no RSI state change.</p>
              )}
            </div>
          </>
        )}
      </section>

      <section className="panel rv-panel" aria-label="Research queue">
        <header><h2 className="t-heading">Research queue</h2><span className="asof">Ranked by reason to inspect, never by predicted return</span></header>
        {!desk.watchlist.length ? (
          <p className="pad">The queue is built from the companies you follow. Follow a company and it can stand here with its reason: a review date you set arriving, a change since your last visit or in this edition, a checkpoint met, results near, or a note gone stale.</p>
        ) : !queue.length ? (
          <p className="pad">Nothing is asking for your attention: no review date you set has arrived, nothing in your names changed beyond the stated floors, no checkpoint is met, and no followed company has results due in the next seven days.</p>
        ) : (
          <>
            <ol className="rows rv-queue" role="list">
              {shownQueue.map((q, i) => (
                <li key={q.sym} className="frow rv-row">
                  <span className="rv-rank" aria-hidden="true">{i + 1}</span>
                  <a href={companyHref(q.sym)}><b>{q.sym}</b><small>{nameOf(q.sym)}</small></a>
                  <span className="rv-reasons">
                    {q.reasons.map((r, j) => <span key={j}>{r.text}</span>)}
                    {q.lastChange && <span className="asof">Last change: {q.lastChange}</span>}
                  </span>
                </li>
              ))}
            </ol>
            <p className="pad asof">{queue.length} of your {desk.watchlist.length} followed {desk.watchlist.length === 1 ? 'name has' : 'names have'} a reason to be looked at{queue.length > shownQueue.length ? <>; the first {shownQueue.length} stand above</> : ''}; the rest are quiet. The order: a review date you set, then a change since your last visit, then a change in this edition, then a checkpoint met, then results near, then a stale note.</p>
          </>
        )}
      </section>
    </>
  );
}

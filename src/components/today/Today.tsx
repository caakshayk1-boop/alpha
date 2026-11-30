'use client';
/** Today (brief Part I §4): an overview that takes one minute. In order: the masthead; a two-column lead (the market read and
 *  what changed in the names you follow); a quiet market strip; at most three ideas worth investigating, each with one reason
 *  and one limitation; results coming up; and one row of previews that link to the pages owning the detail. Every block reads
 *  a feed the site already publishes, through the same shared computations as the pages it previews. Nothing is estimated. */
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Chg, Flash, LazyMount, Skel } from '@/components/ui';
import { FreshnessPill, useDatasetStatus } from '@/components/DataStamp';
import { EvidenceDigest } from '@/components/EvidenceDigest';
import { DotGauge } from '@/components/DotGauge';
import { RulesToday } from '@/components/signals/RuleBoard';
import { MarketClock } from '@/components/MarketClock';
import { dayLabel, useToday } from '@/components/widgets/DayContext';
import { IndexStrip } from '@/components/widgets/IndexStrip';
import { stageWords } from '@/lib/barometer';
import { useFeedWhen, useRotation, useShard, useSignals, useSummary } from '@/lib/data';
import { dateLabel, num } from '@/lib/format';
import { rankIdeas, upcomingResults } from '@/lib/ideas';
import { priceView } from '@/lib/price';
import { readSnapshots, reviewRead, reviewSentence, type Snapshot } from '@/lib/review';
import { ReviewButton } from '@/components/ReviewButton';
import { rotationShift } from '@/lib/rotationShift';
import { sessionHead } from '@/lib/session';
import { companyHref } from '@/lib/slug';
import { useStoredList } from '@/lib/store';
import { takeaway } from '@/lib/takeaway';
import { istHM } from '@/lib/today';
import { useBarometer } from '@/lib/useBarometer';
import { useFirstPlay } from '@/lib/useFirstPlay';

const istToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** 1. Date, session state and the one freshness indicator. */
export function Masthead() {
  const baro = useBarometer();
  const today = useToday();
  const day = today?.day ?? null;
  // one authoritative session state, rendered once: nothing is stated until the live snapshot has answered (or failed)
  const head = baro.settled ? sessionHead(day?.session ?? baro.view?.session ?? null, today?.live.snap ?? null) : null;
  const [date, ...rawState] = (head ?? '').split(' · ');
  const state = rawState.filter((x) => !x.startsWith('NSE '));      // the market clock beside it already says when NSE opens
  return (
    <div className="wrap mast">
      <div className="mast-date" aria-busy={!baro.settled}>{head ? <>{date}{state.length > 0 && <span> · {state.join(' · ')}</span>}</> : <span className="skel" style={{ display: 'inline-block', width: 280, height: 16, verticalAlign: 'middle' }} aria-hidden />}</div>
      <div className="mast-r"><span className="show-sm"><FreshnessPill /></span><span className="today-clock"><MarketClock /></span></div>
    </div>
  );
}

/** 2a. The market read. One sentence, then ONE gauge for the Barometer with its change since the previous reading, the five
 *  drivers as bars, and the working (each driver's evidence, the changes since the last reading, the basis) folded under a
 *  disclosure: every figure stays, each appears once. The day's breadth is its own small bar below. */
/** `part` lets the front page place the headline, the Barometer and the day's breadth in separate grid cells (28 Nov 2026);
 *  with no part, all three render together as before. */
export function MarketRead({ part }: { part?: 'head' | 'baro' | 'breadth' } = {}) {
  const baro = useBarometer();
  const sum = useSummary();
  const today = useToday();
  const play = useFirstPlay('alpha-played-market');
  const v = baro.view, r = v?.reading ?? null;
  const b200 = sum.data?.above200 ?? null;
  const prev = v?.previous ?? null;
  const tk = useMemo(() => (v && r && baro.settled ? takeaway({ score: r.score, band: r.band.t, stage: r.stage?.t ?? null, nifty: r.nifty, drawdownPct: r.drawdownPct, vix: r.vix, asOf: v.session, above200: b200?.above ?? null, with200: b200?.withHistory ?? null, previous: prev }) : null), [v, r, b200, prev, baro.settled]);
  const day = today?.day ?? null;
  const stamp = v ? (v.source === 'live' && v.at ? `Live ${istHM(v.at)} IST` : `${dateLabel(v.session)} close`) : null;
  const [lead, ...rest] = (tk?.headline ?? '').replace(/\.$/, '').split(', ');
  const delta = (a: number | null | undefined, b: number | null | undefined, unit: string, dp = 1) => (typeof a === 'number' && typeof b === 'number' ? `${b > a ? '+' : b < a ? '−' : '±'}${num(Math.abs(b - a), dp)}${unit}` : null);
  const move = r && prev ? r.score - prev.score : null;
  const show = (p: 'head' | 'baro' | 'breadth') => !part || part === p;
  return (
    <div className={part ? `mread mread-${part}` : 'mread'}>
      {!show('head') ? null : tk?.available ? (
        <h1 className="lead-h">{lead}{rest.length > 0 && <>, <em>{rest.join(', ')}</em></>}.</h1>
      ) : baro.error ? <h1 className="lead-h">The market read is not available right now.</h1> : (
        <div role="status" aria-busy="true" aria-label="Loading the market read"><h1 className="lead-h"><span className="sr">Today: the market read</span><span className="skel" style={{ display: 'block', height: '1.1em', width: '82%' }} aria-hidden /></h1></div>
      )}

      {show('baro') && <section className="card mh" aria-labelledby="baro-h" data-play={play ? '' : undefined}>
        <div className="card-h"><h2 id="baro-h">Market barometer</h2><Link className="more" href="/brief/">The brief →</Link></div>
        {r && baro.settled ? (
          <>
            <div className="mh-top">
              <DotGauge value={r.score} play={play}>
                <b className="num dg-n">{r.score}</b>
                <span className="dg-u">of 100 · {r.band.t}</span>
              </DotGauge>
              <div className="mh-side">
                <p className={`mh-chip ${move === null || move === 0 ? '' : move > 0 ? 'up' : 'down'}`}>
                  <span aria-hidden>{move === null ? '' : move > 0 ? '▲' : move < 0 ? '▼' : '•'}</span>
                  {prev && move !== null ? (move === 0 ? `Unchanged from ${dateLabel(prev.date)}` : `${move > 0 ? 'Up' : 'Down'} ${num(Math.abs(move))} ${Math.abs(move) === 1 ? 'point' : 'points'} from ${dateLabel(prev.date)}`) : 'No earlier reading to compare'}
                </p>
                <p className="dim mh-note">A composite research measure, not a probability. {stamp}.</p>
              </div>
            </div>
            {r.parts.length > 0 ? (
              <ul className="mh-parts" aria-label="What makes up the reading">
                {r.parts.map((p, i) => (
                  <li key={p.key} style={{ '--n': i } as React.CSSProperties}>
                    <span className="mh-l">{p.label}</span>
                    <span className="f-bar" aria-hidden><i style={{ width: `${Math.max(0, Math.min(100, p.score))}%` }} /></span>
                    <span className="f-v num">{Math.round(p.score)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="dim" style={{ margin: 0 }}>The factor breakdown is not in this reading.</p>}
            <details className="wk">
              <summary>Show the working</summary>
              <ul className="wk-list">
                {r.parts.map((p) => <li key={p.key}><b>{p.label} <em className="f-w">weight {p.weight}</em></b><span>{p.detail}</span></li>)}
              </ul>
              <p className="dim wk-note">{r.stage ? `Price stage: ${stageWords(r.stage.k)}. ` : ''}{prev && (prev.drawdownPct !== undefined || prev.vix !== undefined) ? `Since ${dateLabel(prev.date)}: Nifty drawdown ${delta(prev.drawdownPct, r.drawdownPct, ' pts') ?? 'n/a'}, India VIX ${delta(prev.vix, r.vix, '') ?? 'n/a'}, stocks above their 200-day ${delta(prev.above200Pct, r.above200Pct, ' pts') ?? 'n/a'}. ` : ''}{b200 && <>At the {sum.data?.as_of ? dateLabel(sum.data.as_of) : 'last'} close, {num(b200.above)} of the {num(b200.withHistory)} names with a 200-day history sat above it (the screen&apos;s count; the Barometer&apos;s own job counts every priced name, so the two can differ).</>}</p>
            </details>
          </>
        ) : baro.error ? <div className="state"><b>The Barometer did not load.</b><p>Nothing is estimated in its place. The market strip below has the index levels.</p></div> : <Skel h={220} />}
      </section>}

      {!show('breadth') ? null : day && day.counted > 0 ? (
        <section className="card tight breadth2 bx" aria-label="The day's breadth">
          <div className="eyebrow">{dayLabel(day, today?.live.snap ?? null)} · {num(day.counted)} stocks</div>
          <div className="bx-row">
            <div className="n up"><Flash value={day.up}>{num(day.up)}</Flash><small>rose</small></div>
            <div className="bx-bar" aria-hidden><i className="u" style={{ width: `${(day.up / day.counted) * 100}%` }} /><i className="f" style={{ width: `${(day.flat / day.counted) * 100}%` }} /><i className="d" style={{ width: `${(day.down / day.counted) * 100}%` }} /></div>
            <div className="n down"><Flash value={day.down}>{num(day.down)}</Flash><small>fell</small></div>
          </div>
          <p className="dim bx-key">{Math.round((day.up / day.counted) * 100)}% rose · {num(day.flat)} unchanged</p>
        </section>
      ) : today && !today.live.loading && !!today.summaryError ? <div className="state" style={{ marginTop: 16 }}><b>The day&apos;s breadth could not be loaded.</b><p>Nothing is estimated in its place.</p></div> : null}
    </div>
  );
}

/** 2b. The names you follow: today's move and what changed since you last marked each one reviewed (brief §7.1). */
export function YourNames() {
  const [watch] = useStoredList('alpha-watchlist');
  const [snaps, setSnaps] = useState<Record<string, Snapshot>>({});
  useEffect(() => { const read = () => setSnaps(readSnapshots()); read(); window.addEventListener('alpha-reviewed', read); return () => window.removeEventListener('alpha-reviewed', read); }, []);
  const shown = watch.slice(0, 6);
  return (
    <section className="card" aria-labelledby="yours-h">
      <div className="card-h"><h2 id="yours-h">Your names</h2>{watch.length > 0 && <Link className="more" href="/desk/">My Desk →</Link>}</div>
      {watch.length === 0 ? (
        <div className="state">
          <b>Follow a company to see what changes.</b>
          <p>Watch one name you already know. Its move, its results date and anything that changes since you last reviewed it will show here. Kept in this browser only.</p>
          <div className="acts">
            <button type="button" className="act primary" onClick={() => window.dispatchEvent(new Event('alpha:search'))}>Find a company</button>
            <Link className="act" href="/screen/">Browse the screen</Link>
          </div>
        </div>
      ) : (
        <>
          <ul className="rows">{shown.map((s) => <li key={s}><NameRow sym={s} snap={snaps[s] ?? null} /></li>)}</ul>
          {watch.length > shown.length && <p className="card-foot">{watch.length - shown.length} more on <Link className="link" href="/desk/">My Desk</Link>.</p>}
        </>
      )}
    </section>
  );
}

function NameRow({ sym, snap }: { sym: string; snap: Snapshot | null }) {
  const sh = useShard(sym);
  const today = useToday();
  const r = sh.data?.row ?? null;
  const pv = r ? priceView(sym, r, today?.live.snap ?? null) : null;
  const read = useMemo(() => (r && snap ? reviewRead(snap, r) : null), [r, snap]);
  const now = istToday();
  const soon = r?.next_earnings && r.next_earnings >= now && Date.parse(r.next_earnings) - Date.parse(now) <= 14 * 864e5 ? r.next_earnings : null;
  const fact = !r ? null
    : read ? reviewSentence(read, dateLabel)
      : soon ? `Results date on file: ${dateLabel(soon)} (not confirmed)` : 'No review baseline yet: mark it reviewed to track changes';
  return (
    <div className="row yrow">
      <Link href={companyHref(sym)} style={{ minWidth: 0 }}>
        <div className="row-t">{sym}</div>
        <div className="row-s">{sh.error ? 'Not in the screened universe' : fact ?? 'Loading…'}</div>
      </Link>
      <div className="row-r">
        {pv?.price != null ? <><Chg v={pv.pct} /><small>₹{num(pv.price, 2)}{pv.source === 'close' ? ` · ${dateLabel(pv.session)} close` : ''}</small></> : sh.loading ? <Skel h={16} w={60} /> : <small>no price</small>}
        {r && <ReviewButton sym={sym} r={r} reviewed={!!snap} className="act quiet yrow-rev" again="Reviewed" />}
      </div>
    </div>
  );
}

/** 3. The quiet market strip: the existing strip, each value with its own last-trade time. */
export function MarketStrip() {
  return <IndexStrip />;
}

/** 4. At most three ideas: one reason, one limitation, a link to the evidence. Same ranking and check count as Tools (A03). */
export function WorthInvestigating() {
  return (
    <section className="wrap section2" aria-labelledby="ideas-h">
      <div className="card-h">
        <div><h2 id="ideas-h" className="sec-title">Worth investigating</h2><p className="sec-sub">Where several of Alpha&apos;s nine research checks agree. A place to start reading, not a recommendation.</p></div>
        <Link className="more" href="/tools/#confluence">The full board →</Link>
      </div>
      <LazyMount minHeight={260}><IdeasBody /></LazyMount>
    </section>
  );
}
function IdeasBody() {
  const s = useFeedWhen('screen', true);
  const eng = useSignals();
  const out = useMemo(() => (s.data ? rankIdeas(s.data.rows, eng.data?.signals ?? [], !!eng.data?.alertable, 3) : null), [s.data, eng.data]);
  if (s.error) return <div className="state"><b>The screen did not load.</b><p>No ideas are shown in its place. <Link className="link" href="/screen/">Open the screen</Link> to try again.</p></div>;
  if (!out) return <div className="ideas" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="idea"><Skel h={22} w="40%" /><Skel h={60} /><Skel h={40} /></div>)}</div>;
  if (!out.ideas.length) return <div className="state"><b>No liquid company passes enough checks today.</b><p>That is the rule working. <Link className="link" href="/screen/">Browse the screen</Link> instead.</p></div>;
  return (
    <>
      <div className="ideas">
        {out.ideas.map((i) => (
          <Link key={i.r.sym} href={companyHref(i.r.sym)} className="idea">
            <div className="idea-top"><div style={{ minWidth: 0 }}><div className="idea-sym">{i.r.sym}</div><div className="idea-name">{i.r.name}</div></div><span className="pill nodot num" title={`${i.passed} passed of ${i.known} that apply; ${i.total - i.known} of ${i.total} not applicable or unavailable. Rule set ${i.d.version}.`}>{i.passed} of {i.known} checks</span></div>
            <div><div className="idea-k">Reason</div><p>{i.reason}</p></div>
            <div><div className="idea-k">{i.limitationKind === 'data' ? 'Data limitation' : 'Limitation'}</div><p className="lim">{i.limitation}</p></div>
            <div className="idea-foot"><span>{i.r.sector}</span><span className="link">Read the evidence →</span></div>
          </Link>
        ))}
      </div>
      <p className="dim" style={{ fontSize: 13, margin: '10px 0 0' }}>Ranked from {num(out.ranked)} liquid companies at the {dateLabel(s.data?.rows[0]?.last_date ?? null)} close; {num(out.skipped)} left out for having fewer than six applicable checks. <Link className="link" href="/about/#confluence">How it is ranked</Link></p>
    </>
  );
}

/** 5. Results coming up: names you follow first. Dates are the screen's, unconfirmed, and say so (E12). */
export function ComingUp() {
  return (
    <section className="card" aria-labelledby="coming-h">
      <div className="card-h"><h2 id="coming-h">Coming up</h2><Link className="more" href="/calendar/">Calendar →</Link></div>
      <LazyMount minHeight={160}><ComingBody /></LazyMount>
    </section>
  );
}
function ComingBody() {
  const s = useFeedWhen('screen', true);
  const [watch] = useStoredList('alpha-watchlist');
  const list = useMemo(() => (s.data ? upcomingResults(s.data.rows, watch, istToday(), 14, 6) : null), [s.data, watch]);
  if (s.error) return <p className="dim" style={{ margin: 0 }}>Results dates could not be loaded.</p>;
  if (!list) return <Skel h={140} />;
  if (!list.length) return <div className="state"><b>No results date on file in the next two weeks.</b><p>The calendar lists later dates.</p></div>;
  return (
    <>
      <ul className="rows">{list.map((u) => <li key={u.sym}><Link className="row" href={companyHref(u.sym)}><span style={{ minWidth: 0 }}><span className="row-t">{u.sym}</span>{u.followed && <span className="pill acc nodot" style={{ marginLeft: 8 }}>Following</span>}<div className="row-s">{u.name}</div></span><span className="row-r num">{dateLabel(u.date)}<small>estimated</small></span></Link></li>)}</ul>
      <p className="card-foot">Dates are the screen&apos;s estimates, not exchange confirmations. Check the company&apos;s filing before relying on one.</p>
    </>
  );
}

/** 6. One row of previews, each a doorway to the page that owns the detail. */
export function Previews() {
  return (
    <>
      <section className="card" aria-labelledby="rt-h" style={{ marginBottom: 'var(--sp-5, 24px)' }}>
        <div className="card-h"><h2 id="rt-h">Signals by rule</h2><Link className="more" href="/engines/">All ten price and volume rules →</Link></div>
        <RulesToday />
        <p className="card-foot">How many liquid stocks matched each fixed price or volume rule at the last close. These are different from the nine research checks on company pages. Observations, not recommendations.</p>
      </section>
      <div className="grid-2 previews">
        <SignalsStatus />
        <RotationPreview />
      </div>
    </>
  );
}

/** Signals in one card, with the reasons kept apart (H05): the market gate, the input data, the engine's validation and
 *  whether anything is published. An empty book leads with the reason and a research action, never a P&L call (H06). */
function SignalsStatus() {
  const eng = useSignals();
  const { items } = useDatasetStatus();
  const st = items.find((i) => i.id === 'engines');
  const f = eng.data;
  const open = (f?.signals ?? []).filter((x) => x.status === 'open').length, pending = (f?.signals ?? []).filter((x) => x.status === 'pending').length;
  const lines: [string, string, 'ok' | 'warn' | 'bad'][] = f ? [
    ['Market gate', f.gate.on ? `on: all 4 checks pass at the ${dateLabel(f.gate.date)} close` : `off: ${f.gate.passed} of 4 checks pass at the ${dateLabel(f.gate.date)} close`, f.gate.on ? 'ok' : 'bad'],
    ['Input data', st ? (st.state === 'current' ? `current, through ${dateLabel(f.data_through)}` : `through ${dateLabel(f.data_through)}, ${st.lagSessions} session${st.lagSessions === 1 ? '' : 's'} behind`) : `through ${dateLabel(f.data_through)}`, st && st.state !== 'current' ? 'warn' : 'ok'],
    ['Validation', f.alertable ? 'holdout passed: alerts may be sent' : 'holdout not passed: research only, alerts off', f.alertable ? 'ok' : 'warn'],
    ['Paper book', open + pending ? `${num(open)} open, ${num(pending)} waiting to enter` : 'no open or pending paper trade', 'ok'],
  ] : [];
  return (
    <section className="card" aria-labelledby="sig-h">
      <div className="card-h"><h2 id="sig-h">Signals · Swing v2</h2><Link className="more" href="/engines/">Setups and method →</Link></div>
      {!f ? (eng.error ? <p className="dim" style={{ margin: 0 }}>The signal book did not load.</p> : <Skel h={120} />) : (
        <>
          <ul className="rows">{lines.map(([k, t, tone]) => <li key={k} className="row kvrow"><span className="row-s">{k}</span><span><span className={`pill ${tone} nodot`} style={{ marginRight: 6 }}>{tone === 'ok' ? 'OK' : tone === 'warn' ? 'Note' : 'Off'}</span>{t}</span></li>)}</ul>
          <p className="card-foot">{open + pending === 0 ? <>No new paper setups: {f.gate.on ? 'no stock passed every rule' : 'the market gate is off'}, assessed through {dateLabel(f.data_through)}. <Link className="link" href="/screen/">Review candidates on the screen</Link>.</> : <><Link className="link" href="/trades/">The paper book</Link>, marked to the latest price. Paper only, never a broker fill.</>}</p>
        </>
      )}
    </section>
  );
}

/** Rotation in one line each way, with the week it describes (E09: a week in progress says so first). */
function RotationPreview() {
  const r = useRotation();
  const { items } = useDatasetStatus();
  const st = items.find((i) => i.id === 'rotation');
  const s = useMemo(() => (r.data ? rotationShift(r.data, 4) : []), [r.data]);
  const top = s[0], bottom = s[s.length - 1];
  return (
    <section className="card" aria-labelledby="rot-h">
      <div className="card-h"><h2 id="rot-h">Rotation · 4 weeks</h2><Link className="more" href="/rotation/">All groups →</Link></div>
      {!r.data ? (r.error ? <p className="dim" style={{ margin: 0 }}>Rotation did not load.</p> : <Skel h={120} />) : !top ? <p className="dim" style={{ margin: 0 }}>Not enough weeks on file.</p> : (
        <>
          <ul className="rows">
            <li className="row"><span style={{ minWidth: 0 }}><span className="row-s">Gaining most against the Nifty</span><div className="row-t">{top.name}</div></span><span className="row-r"><Chg v={top.shift} dp={1} /><small>{top.real ? 'NSE index' : `Alpha basket, ${top.members} stocks`}</small></span></li>
            <li className="row"><span style={{ minWidth: 0 }}><span className="row-s">Losing most</span><div className="row-t">{bottom.name}</div></span><span className="row-r"><Chg v={bottom.shift} dp={1} /><small>{bottom.real ? 'NSE index' : `Alpha basket, ${bottom.members} stocks`}</small></span></li>
          </ul>
          <p className="card-foot">{st?.note ? `Week in progress; through ${st.asOf ? dateLabel(st.asOf) : 'the latest session'}. ` : st?.asOf ? `Through ${dateLabel(st.asOf)}. ` : ''}Relative strength against the Nifty, refreshed weekly. NSE indices and Alpha baskets are different universes and can disagree.</p>
        </>
      )}
    </section>
  );
}

/** What the feeds recorded lately for the names you follow, newest first; the full digest is a tab on My Desk. */
export function EvidenceOnNames() {
  return (
    <section className="card" aria-labelledby="ev-h">
      <div className="card-h"><h2 id="ev-h">Evidence on your names</h2><Link className="more" href="/desk/#digest">Digest →</Link></div>
      <EvidenceDigest compact />
    </section>
  );
}

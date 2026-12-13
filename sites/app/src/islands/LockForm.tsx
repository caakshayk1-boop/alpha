import { useEffect, useMemo, useRef, useState } from 'react';
import { useLedger, todayIso } from '../lib/client/device.ts';
import { checkLock, lockDecision, CHECKLIST_LABELS, SOURCES, type Draft, type Checklist, type Source, type Decision } from '../lib/ledger/schema.ts';
import { Loading, ErrorBox, StateBox } from './ui.tsx';
import HoldButton from './HoldButton.tsx';
/* Decide: the pre-decision checklist and the lock. A paper decision, never an order: nothing here reaches a broker. */
const SRC_LABEL: Record<Source, string> = { board: 'The review board', rulebook: 'A Rulebook screen', tripwire: 'A Tripwire engine', alpha: 'An Alpha signal', own: 'My own idea' };
const blankCheck: Checklist = { ruleFired: false, withinLimits: false, reasonWritten: false, exitLevelSet: false };
export default function LockForm() {
  const { view, commit } = useLedger();
  const [d, setD] = useState<Draft>({ symbol: '', source: 'own', action: 'paper-take', reason: '', level: null, riskPct: 0, checklist: blankCheck });
  const [trips, setTrips] = useState<{ rule: string; message: string; action: string }[] | null>(null);
  const [locked, setLocked] = useState<Decision | null>(null);
  const tripsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const sym = (q.get('sym') ?? '').replace(/[^A-Za-z0-9&.-]/g, '').slice(0, 24);
    const src = q.get('src') as Source | null;
    if (sym || src) setD((x) => ({ ...x, symbol: sym || x.symbol, source: src && SOURCES.includes(src) ? src : x.source }));
  }, []);
  useEffect(() => { const r = view.ledger.rulebook; if (r && d.riskPct === 0 && d.action === 'paper-take') setD((x) => ({ ...x, riskPct: r.riskPct })); }, [view.ledger.rulebook]);
  const live = useMemo(() => checkLock(view.ledger, d), [view.ledger, d]);
  if (view.phase === 'loading') return <Loading lines={5} hold="lock" />;
  if (view.phase === 'error') return <ErrorBox error={view.error} />;
  const r = view.ledger.rulebook;
  if (!r) return (
    <StateBox eyebrow="No rulebook yet" title="Rules come before decisions">
      <p>The lock checks every decision against your own rules. Write them first; it is three questions.</p>
      <div className="btns"><a className="btn primary" href="/decide/start/">Answer three questions</a></div>
    </StateBox>
  );
  if (locked) return (
    <section className="sec" aria-live="polite">
      <p className="eyebrow">Locked · {locked.id}</p>
      <h2>{locked.action === 'sit-out' ? `You sat out ${locked.symbol}` : `${locked.symbol} is locked on paper`}</h2>
      <p className="lede">It is time-stamped and sealed with a fingerprint of everything you wrote. It can't be edited; the evening outcome is added beside it.</p>
      <p className="note mono">sha-256 {locked.hash.slice(0, 16)}…</p>
      <div className="btns"><a className="btn primary" href="/prove/ledger/">See my ledger</a><button className="btn" type="button" onClick={() => { setLocked(null); setTrips(null); setD({ symbol: '', source: 'own', action: 'paper-take', reason: '', level: null, riskPct: r.riskPct, checklist: blankCheck }); }}>Lock another</button></div>
    </section>
  );
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD({ ...d, [k]: v }); setTrips(null); };
  const take = d.action === 'paper-take';
  const confirm = async () => {
    const res = checkLock(view.ledger, d);
    if (!res.ok) {
      setTrips(res.trips);
      const el = tripsRef.current; if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      return false;
    }
    try {
      const L = await lockDecision(view.ledger, d, todayIso());
      if (!commit(L)) { setTrips([{ rule: 'device', message: 'This device did not keep the decision.', action: 'Export your ledger, then try in a normal browser window.' }]); return false; }
      setLocked(L.decisions.at(-1)!); return true;
    } catch (e) { setTrips([{ rule: 'lock', message: e instanceof Error ? e.message : String(e), action: 'Check the form and hold again.' }]); return false; }
  };
  const need = take ? (Object.keys(CHECKLIST_LABELS) as (keyof Checklist)[]) : (['reasonWritten'] as (keyof Checklist)[]);
  return (
    <form className="cols side" onSubmit={(e) => e.preventDefault()}>
      <div>
        <section className="sec">
          <p className="eyebrow">1 · What</p>
          <div className="choice">
            <label><input type="radio" name="action" checked={take} onChange={() => set('action', 'paper-take')} />Take on paper</label>
            <label><input type="radio" name="action" checked={!take} onChange={() => setD({ ...d, action: 'sit-out', level: null, riskPct: 0 })} />Sit out</label>
          </div>
          <label className="field"><span>Stock</span><input value={d.symbol} onChange={(e) => set('symbol', e.target.value.toUpperCase())} placeholder="NSE symbol, e.g. INFY" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={24} /></label>
          <label className="field"><span>Where it came from</span>
            <select value={d.source} onChange={(e) => set('source', e.target.value as Source)}>{SOURCES.map((s) => <option key={s} value={s}>{SRC_LABEL[s]}</option>)}</select>
          </label>
        </section>
        {take && (
          <section className="sec">
            <p className="eyebrow">2 · Levels, not forecasts</p>
            <label className="field"><span>The level where you would close it on paper (₹)</span>
              <input inputMode="decimal" value={d.level ?? ''} onChange={(e) => { const n = Number(e.target.value.replace(/[^0-9.]/g, '')); set('level', e.target.value === '' || !Number.isFinite(n) ? null : n); }} placeholder="e.g. 1,342.20" /></label>
            <div className="field"><span>Risk on this one, share of the paper account</span>
              <div className="choice">{[0.25, 0.5, 1, 2].filter((x) => x <= r.riskPct).map((x) => <label key={x}><input type="radio" name="risk" checked={d.riskPct === x} onChange={() => set('riskPct', x)} />{x}%</label>)}</div>
              <span className="note">Your rule 2 caps this at {r.riskPct}%.</span></div>
          </section>
        )}
        <section className="sec">
          <p className="eyebrow">{take ? '3' : '2'} · Why, in your words</p>
          <label className="field"><span className="sr">Reason</span><textarea value={d.reason} onChange={(e) => set('reason', e.target.value)} placeholder={take ? 'Which of your rules applies, and what would make you close it.' : 'Why you are sitting this one out.'} maxLength={600} /></label>
        </section>
      </div>
      <div>
        <section className="sec">
          <p className="eyebrow">Checklist · {need.filter((k) => d.checklist[k]).length} of {need.length}</p>
          {need.map((k) => <label key={k} className="check"><input type="checkbox" checked={d.checklist[k]} onChange={(e) => set('checklist', { ...d.checklist, [k]: e.target.checked })} /><span>{CHECKLIST_LABELS[k]}</span></label>)}
        </section>
        <section className="sec">
          <p className="eyebrow">Your rules, against this</p>
          <ul className="rows">
            <li><span className="k">Open now</span><span className="num">{live.trips.some((t) => t.rule === 'open-limit') ? '✗' : '✓'} rule 1</span></li>
            {take && <li><span className="k">Risk</span><span className="num">{live.trips.some((t) => t.rule === 'risk') ? '✗' : '✓'} rule 2</span></li>}
            {take && <li><span className="k">Closing level set</span><span className="num">{live.trips.some((t) => t.rule === 'level') ? '✗' : '✓'} rule 3</span></li>}
            <li><span className="k">Reason written</span><span className="num">{live.trips.some((t) => t.rule === 'reason') ? '✗' : '✓'} rule 3</span></li>
          </ul>
          <div ref={tripsRef} aria-live="assertive">
            {trips && <ul className="trips">{trips.map((t) => <li key={t.rule}><b>{t.message}</b><span>{t.action}</span></li>)}</ul>}
          </div>
          <HoldButton label={take ? 'Hold to lock on paper' : 'Hold to lock the sit-out'} busyLabel="Locking" doneLabel="Locked" onConfirm={confirm} describedBy="lock-note" />
          <p id="lock-note" className="note">Press and hold. A locked decision is permanent: it can't be edited, only given an outcome. Paper only; nothing is sent anywhere.</p>
        </section>
      </div>
    </form>
  );
}

import { useState } from 'react';
import { useLedger, todayIso } from '../lib/client/device.ts';
import { rulebookFrom, RISK_CHOICES, type Answers, type CheckIn, type RiskPct } from '../lib/ledger/schema.ts';
import { Loading, ErrorBox, StateBox, dayLabel } from './ui.tsx';
/* Onboarding: three questions → rulebook v1 → the first paper decision. The answers set only your own limits and routine. */
const OPEN = [1, 3, 5, 10];
const ROUTINE: { v: CheckIn; l: string }[] = [{ v: 'morning', l: 'Mornings' }, { v: 'evening', l: 'Evenings' }, { v: 'both', l: 'Both' }];
export default function Onboarding() {
  const { view, commit } = useLedger();
  const [step, setStep] = useState(0);
  const [a, setA] = useState<Partial<Answers>>({});
  const [err, setErr] = useState<string | null>(null);
  if (view.phase === 'loading') return <Loading hold="start" />;
  if (view.phase === 'error') return <ErrorBox error={view.error} />;
  if (view.ledger.rulebook && step < 3) return (
    <StateBox eyebrow="Already set" title={`Your rulebook has been set since ${dayLabel(view.ledger.rulebook.createdAt)}`}>
      <p>Rules stay fixed so the record means something. Read them, or go straight to a decision.</p>
      <div className="btns"><a className="btn primary" href="/decide/lock/">Lock a decision</a><a className="btn" href="/decide/">Read my rules</a></div>
    </StateBox>
  );
  const Q = [
    { k: 'maxOpen', q: 'How many paper decisions will you hold open at once, at most?', d: 'Fewer is easier to follow. You can sit out as often as you like; a sit-out never counts.',
      opts: OPEN.map((n) => ({ v: n, l: String(n) })) },
    { k: 'riskPct', q: 'How much of the paper account will you put at risk on one decision?', d: 'Risk is the distance to the level where you would close it, as a share of the paper account.',
      opts: RISK_CHOICES.map((n) => ({ v: n, l: `${n}%` })) },
    { k: 'checkIn', q: 'When will you check in?', d: 'The loop is a morning brief and an evening outcome. Pick the times you will keep.',
      opts: ROUTINE.map((x) => ({ v: x.v, l: x.l })) },
  ] as const;
  if (step === 3) {
    const r = view.ledger.rulebook!;
    return (
      <section className="sec">
        <p className="eyebrow">Rulebook v1 · saved on this device</p>
        <h2>Your rules are written</h2>
        <ol className="rows">{r.rules.map((t, i) => <li key={i}><span><span className="tag">Rule {i + 1}</span><br />{t}</span><span /></li>)}</ol>
        <p className="lede">Next, lock your first paper decision. Sitting out counts as a decision too.</p>
        <div className="btns"><a className="btn primary" href="/decide/lock/">Lock my first decision</a><a className="btn quiet" href="/">Back to home</a></div>
      </section>
    );
  }
  const cur = Q[step];
  const val = (a as Record<string, unknown>)[cur.k];
  const nextStep = () => {
    if (step < 2) { setStep(step + 1); return; }
    try {
      const r = rulebookFrom({ maxOpen: a.maxOpen!, riskPct: a.riskPct as RiskPct, checkIn: a.checkIn as CheckIn }, todayIso());
      if (!commit({ ...view.ledger, rulebook: r, updatedAt: todayIso() })) { setErr('This device did not keep your rulebook. Private browsing often blocks saved data.'); return; }
      setStep(3);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <form className="sec" onSubmit={(e) => { e.preventDefault(); if (val != null) nextStep(); }}>
      <p className="eyebrow">Question {step + 1} of 3</p>
      <fieldset className="field">
        <legend><h2>{cur.q}</h2></legend>
        <p className="note">{cur.d}</p>
        <div className="choice" role="radiogroup">
          {cur.opts.map((o) => (
            <label key={String(o.v)}><input type="radio" name={cur.k} checked={val === o.v} onChange={() => setA({ ...a, [cur.k]: o.v })} />{o.l}</label>
          ))}
        </div>
      </fieldset>
      {err && <ul className="trips"><li><b>Not saved</b>{err}</li></ul>}
      <div className="btns">
        <button className="btn primary" type="submit" disabled={val == null}>{step < 2 ? 'Next' : 'Write my rulebook'}</button>
        {step > 0 && <button className="btn quiet" type="button" onClick={() => setStep(step - 1)}>Back</button>}
      </div>
    </form>
  );
}

import { useState } from 'react';
import { positionPlan, recoveryPlan, cagrPlan, dcfCheck, impliedGrowth } from '../lib/tools-math.ts';
/** Four calculators, arithmetic on the reader's own numbers. Every input is checked and a bad one says what is wrong; nothing is stored. */
const fmt = (v: number, dp = 0) => v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }).replace('-', '−');
function F({ id, label, v, set, err, suffix }: { id: string; label: string; v: string; set: (s: string) => void; err?: string; suffix?: string }) {
  return <div className="tf"><label htmlFor={id}>{label}{suffix && <small> {suffix}</small>}</label><input id={id} className="field" inputMode="decimal" value={v} onChange={(e) => set(e.target.value)} aria-invalid={!!err} aria-describedby={err ? `${id}-e` : undefined} />{err && <p id={`${id}-e`} className="tf-e">{err}</p>}</div>;
}
const n = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(/,/g, '')));
export default function Tools() {
  const [cap, setCap] = useState('500000'), [risk, setRisk] = useState('1'), [en, setEn] = useState('1000'), [st, setSt] = useState('950');
  const pp = positionPlan(n(cap), n(risk), n(en), n(st));
  const [fall, setFall] = useState('30'); const rp = recoveryPlan(n(fall));
  const [a, setA] = useState('100000'), [b, setB] = useState('250000'), [yr, setYr] = useState('7'); const cp = cagrPlan(n(a), n(b), n(yr));
  const [px, setPx] = useState('3500'), [eps, setEps] = useState('125'), [rr, setRr] = useState('12'), [tg, setTg] = useState('5'), [dy, setDy] = useState('10');
  const de = dcfCheck(n(rr), n(tg), n(dy)); const pxe = !(n(px) > 0) ? 'Enter a price above ₹0.' : undefined, epse = !(n(eps) > 0) ? 'Enter earnings per share above ₹0: with no profit there is nothing to discount.' : undefined;
  const ig = !Object.keys(de).length && !pxe && !epse ? impliedGrowth(n(px), n(eps), n(rr) / 100, n(dy), n(tg) / 100) : null;
  return (
    <div className="tools grid-2">
      <section className="panel pad tool" aria-labelledby="t1"><h2 id="t1" className="t-heading">Position size</h2><p className="t-small">How many shares a stop allows, for the share of capital you are prepared to lose.</p>
        <div className="tf-g"><F id="t1c" label="Capital, ₹" v={cap} set={setCap} err={!pp.ok ? pp.errors.capital : undefined} /><F id="t1r" label="Risk per trade" suffix="% of capital" v={risk} set={setRisk} err={!pp.ok ? pp.errors.risk : undefined} /><F id="t1e" label="Entry, ₹" v={en} set={setEn} err={!pp.ok ? pp.errors.entry : undefined} /><F id="t1s" label="Stop, ₹" v={st} set={setSt} err={!pp.ok ? pp.errors.stop : undefined} /></div>
        {pp.ok && <p className="tool-out" role="status"><b>{fmt(pp.value.qty)} shares</b>, ₹{fmt(pp.value.qty * n(en))} at the entry. A fill at the stop loses ₹{fmt(pp.value.loss)}, {pp.value.capped ? 'below the budget because the capital, not the risk, sets the size' : `inside the ₹${fmt(pp.value.budget)} budget`}. Gaps can fill below a stop.</p>}</section>
      <section className="panel pad tool" aria-labelledby="t2"><h2 id="t2" className="t-heading">Recovery</h2><p className="t-small">The gain that undoes a fall.</p>
        <div className="tf-g"><F id="t2f" label="Fall" suffix="%" v={fall} set={setFall} err={!rp.ok ? rp.errors.loss : undefined} /></div>
        {rp.ok && <p className="tool-out" role="status">A fall of {fmt(n(fall), 1)}% needs a gain of <b>{fmt(rp.value, 1)}%</b> to get back to where it started.</p>}</section>
      <section className="panel pad tool" aria-labelledby="t3"><h2 id="t3" className="t-heading">Compound rate</h2><p className="t-small">The yearly rate that turns one value into another.</p>
        <div className="tf-g"><F id="t3a" label="Start, ₹" v={a} set={setA} err={!cp.ok ? cp.errors.from : undefined} /><F id="t3b" label="End, ₹" v={b} set={setB} err={!cp.ok ? cp.errors.to : undefined} /><F id="t3y" label="Years" v={yr} set={setYr} err={!cp.ok ? cp.errors.years : undefined} /></div>
        {cp.ok && <p className="tool-out" role="status"><b>{fmt(cp.value.rate, 2)}% a year</b>, a multiple of {fmt(cp.value.multiple, 2)}.</p>}</section>
      <section className="panel pad tool" aria-labelledby="t4"><h2 id="t4" className="t-heading">Reverse DCF</h2><p className="t-small">The earnings growth today’s price already assumes, for your required return.</p>
        <div className="tf-g"><F id="t4p" label="Price, ₹" v={px} set={setPx} err={pxe} /><F id="t4e" label="Earnings per share, ₹" v={eps} set={setEps} err={epse} /><F id="t4r" label="Required return" suffix="% a year" v={rr} set={setRr} err={de.rate} /><F id="t4t" label="Growth after" suffix="% a year" v={tg} set={setTg} err={de.terminal} /><F id="t4y" label="Years of growth" v={dy} set={setDy} err={de.years} /></div>
        {!Object.keys(de).length && !pxe && !epse && <p className="tool-out" role="status">{ig == null ? 'No growth rate between −30% and 80% a year makes these earnings worth this price.' : <>The price assumes earnings grow <b>{fmt(ig * 100, 1)}% a year</b> for {n(dy)} years, then {n(tg)}% for ever, discounted at {n(rr)}%.</>}</p>}</section>
    </div>
  );
}

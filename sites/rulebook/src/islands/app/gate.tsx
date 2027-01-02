import { useMemo, useRef, useState, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog } from '@base-ui/react/dialog';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import uPlot from 'uplot'; import 'uplot/dist/uPlot.min.css';
import { checkEntry, openTrade, closeTrade, reviewTrade, lockState, journal, canEditRules, processBadges, maxDrawdown, tradeResult, emptyBook, type EntryInput, type Rules, type Book, type GateTrade } from '@rb/gate.ts';
import { chargesFor, sum as chargesSum, CHARGES_VERSION } from '@rb/charges.ts';
import { positionSize } from '@rb/accounting.ts';
import { siteQuotes } from '@askakshay/ui/nse-quotes';
import { useBook, sessionToday, download, rupee, storageWorks } from './store.ts'; import { TextField, Toggle, num, SEBI } from './ui.tsx';

const today = sessionToday();
const SETUPS = ['Pullback to a moving average', 'Breakout from a base', 'Reversal at support', 'Earnings or event', 'Other (describe in the trigger)'];

/** Handed over from an entry page: /gate/?s=TCS&stop=3000&target=3500. Read once, so it survives a visit to the Rules tab. */
const PRE = (() => { const q = new URLSearchParams(location.search), n = (k: string) => { const v = Number(q.get(k)); return v > 0 ? String(v) : ''; }, s = (q.get('s') ?? '').toUpperCase(); return /^[A-Z0-9&-]{1,20}$/.test(s) ? { symbol: s, stop: n('stop'), target: n('target') } : {}; })();
type Mark = { px: number; t: number };
/** The last delayed price for each name on show, asked for once a minute while the page is visible. A name with no price stays without one. */
function useMarks(syms: string[]): Record<string, Mark> {
  const [m, setM] = useState<Record<string, Mark>>({}); const key = [...new Set(syms)].sort().join(',');
  useEffect(() => { if (!key) return; let live = true;
    const load = async () => { if (document.visibilityState === 'hidden') return; const got = await siteQuotes('rulebook', key.split(',')); if (!live) return; const fresh = Object.fromEntries(got.filter(([, q]: any) => q[0] > 0 && q[2] > 0).map(([s, q]: any) => [s, { px: q[0], t: q[2] }])); setM((x) => ({ ...x, ...fresh })); };
    const first = setTimeout(load, 350), again = setInterval(load, 60000); return () => { live = false; clearTimeout(first); clearInterval(again); }; }, [key]);
  return m;
}
const seen = (t: number) => new Date(t * 1000).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const signedR = (r: number) => `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(2)}R`;

function Lock({ book }: { book: Book }) {
  const l = lockState(book, today); if (!l.locked) return null;
  return (<div className="lock" role="alert" aria-live="assertive"><span className="label">Terminal locked until {l.until}</span><p className="quote">You wrote: “{l.quote}”</p><p className="small">You set this rule while calm. It is a limit you chose, not a judgement. {l.reason === 'daily-loss' ? 'Your daily loss limit was reached.' : 'Your maximum number of trades for the day was reached.'} The terminal opens again at the next session. Nothing needs doing until then.</p></div>);
}
const CHARGE_LABEL: Record<string, string> = { brokerage: 'Brokerage', stt: 'STT', exchange: 'Exchange charge', sebi: 'SEBI fee', gst: 'GST', stamp: 'Stamp duty', dp: 'DP charge' };
/** The pre-commit panel (Wise's pattern: the full cost before the commitment, never after). It prices the trade the
 *  form currently describes with the same versioned charges model that charges the public book's fills: the risk,
 *  every charge itemised on both sides, and the worst case at the stop. It renders plainly — no motion on a commit
 *  surface — and until entry, stop and size exist it says what it is waiting for, in place. */
function PreCommit({ f, rules }: { f: { entry: string; stop: string; risk: string; over: boolean; qty: string }; rules: Rules }) {
  const entry = num(f.entry), stop = num(f.stop), riskPct = num(f.risk);
  const computed = entry != null && stop != null && riskPct != null ? positionSize(rules.accountSize, riskPct, entry, stop) : null;
  const overrideQty = f.over ? num(f.qty) : null;
  const qty = overrideQty != null && Number.isInteger(overrideQty) && overrideQty > 0 ? overrideQty : computed;
  if (entry == null || stop == null || !(entry > stop) || qty == null || qty < 1) {
    return (<section className="gate-panel gp-wait" aria-label="Cost of this trade"><h3 className="lbl">Before you enter — the full cost</h3>
      <p className="small muted">The risk, every charge and the worst case appear here as soon as the entry price, the stop and the size are set — before the Enter button can be used. Nothing about the cost of a trade should arrive after it.</p></section>);
  }
  const buy = chargesFor('buy', qty, entry), sell = chargesFor('sell', qty, stop);
  const buyTotal = chargesSum(buy), sellTotal = chargesSum(sell);
  const risk = qty * (entry - stop), worst = risk + buyTotal + sellTotal;
  return (<section className="gate-panel" aria-label="Cost of this trade"><h3 className="lbl">Before you enter — the full cost</h3>
    <dl className="gp-lines">
      <div><dt>Money committed ({qty} shares at ₹{entry}, plus entry charges)</dt><dd>{rupee(qty * entry + buyTotal)}</dd></div>
      <div><dt>At risk to your stop at ₹{stop}</dt><dd>{rupee(risk)}</dd></div>
      <div><dt>Charges on entry</dt><dd>{rupee(buyTotal)}</dd></div>
      {buy.map((l) => <div className="gp-sub" key={'b' + l.kind}><dt>{CHARGE_LABEL[l.kind] ?? l.kind}</dt><dd>{rupee(l.amount)}</dd></div>)}
      <div><dt>Charges if it exits at the stop (estimated)</dt><dd>{rupee(sellTotal)}</dd></div>
      {sell.map((l) => <div className="gp-sub" key={'s' + l.kind}><dt>{CHARGE_LABEL[l.kind] ?? l.kind}</dt><dd>{rupee(l.amount)}</dd></div>)}
      <div className="gp-worst"><dt>Worst case at the stop</dt><dd>−{rupee(worst)}</dd></div>
    </dl>
    {overrideQty != null && computed != null && overrideQty !== computed && <p className="small muted">Priced on your override size of {overrideQty} shares. The computed size is {computed} shares.</p>}
    <p className="small muted">The worst case assumes a fill exactly at the stop; a gap through it loses more. Charges model {CHARGES_VERSION} — the same model that charges the public book’s fills. The recorded fill will carry its own itemised charges.</p></section>);
}
function Entry({ book, set }: { book: Book; set: (b: Book) => void }) {
  const [done, setDone] = useState('');
  const [f, setF] = useState({ symbol: '', setup: '', trigger: '', stop: '', target: '', ...PRE, risk: book.rules ? String(book.rules.riskPct) : '1', entry: '', over: false, qty: '', reason: '' });
  useEffect(() => { if (book.rules) setF((x) => ({ ...x, risk: x.risk || String(book.rules!.riskPct) })); }, [book.rules]);
  const input: EntryInput = { symbol: f.symbol, setup: f.setup, trigger: f.trigger, stop: num(f.stop), target: num(f.target), riskPct: num(f.risk), entryPrice: num(f.entry), qtyOverride: f.over ? num(f.qty) : null, overrideReason: f.reason };
  const c = checkEntry(input, book.rules); const locked = lockState(book, today).locked; const [err, setErr] = useState('');
  const seed = (document.getElementById('shortlist-data')?.textContent ?? '[]'); const names: string[] = useMemo(() => { try { return JSON.parse(seed); } catch { return []; } }, [seed]);
  const k = (key: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [key]: v }));
  const sym = f.symbol.trim().toUpperCase(), last = useMarks(names.includes(sym) || /^[A-Z0-9&-]{3,20}$/.test(sym) ? [sym] : [])[sym];
  if (!book.rules) return (<div className="card"><h2>Set your rules first</h2><p>The Gate needs your account size, risk per trade, daily loss limit and trade limit before it opens. Set them while calm.</p><a className="btn" href="#rules">Set my rules</a></div>);
  if (locked) return <Lock book={book} />;
  return (<form className="card" onSubmit={(e) => { e.preventDefault(); const r = openTrade(book, input, today); if (r.error) { setErr(r.error); return; } setErr(''); set(r.book); setDone(`${input.symbol.trim().toUpperCase()} recorded, with its stop attached. It is in Open positions.`); setF({ ...f, symbol: '', setup: '', trigger: '', stop: '', target: '', entry: '', over: false, qty: '', reason: '' }); }} aria-describedby="gate-missing" noValidate>
    {done && <p className="gate-done small" role="status">{done}</p>}
    <div className="card-head"><h2>New paper trade</h2><span className="stamp">Dated {today} · simulated</span></div>
    <p className="small muted">1 Choose a stock. 2 Fill all five checklist items. 3 The size is computed for you. 4 Stop and target attach when you enter.</p>
    <datalist id="names">{names.map((n) => <option key={n} value={n} />)}</datalist>
    <div className="field"><label className="lbl" htmlFor="sym">1 · Stock</label><input id="sym" list="names" value={f.symbol} onChange={(e) => k('symbol')(e.target.value)} placeholder="NSE symbol, for example TCS" autoComplete="off" /><span className="hint">{names.length ? 'The current screen lists are suggested. Any NSE symbol works.' : 'Any NSE symbol works.'}</span></div>
    <fieldset className="card"><legend className="label">2 · The five-item checklist</legend>
      <div className="field"><label className="lbl" htmlFor="setup">Setup</label><select id="setup" value={f.setup} onChange={(e) => k('setup')(e.target.value)}><option value="">Name your setup…</option>{SETUPS.map((s) => <option key={s}>{s}</option>)}</select></div>
      <TextField id="trigger" label="Entry trigger" hint="The event that makes this entry valid. In your words." value={f.trigger} onChange={k('trigger')} />
      <TextField id="stop" label="Stop price (₹)" inputMode="decimal" value={f.stop} onChange={k('stop')} /><TextField id="target" label="Target price (₹), yours" hint="Your own exit level for this paper trade. It is not a recommendation." inputMode="decimal" value={f.target} onChange={k('target')} />
      <TextField id="risk" label="Risk on this trade (% of account)" hint={`Your rule: ${book.rules.riskPct}%. Maximum accepted here: 5%.`} inputMode="decimal" value={f.risk} onChange={k('risk')} /></fieldset>
    <TextField id="entry" label="Entry price (₹)" hint="The price you see on screen for this paper fill." inputMode="decimal" value={f.entry} onChange={k('entry')} />
    {last && <p className="gate-last small"><span>{sym} last traded at <b>₹{last.px.toLocaleString('en-IN')}</b>, {seen(last.t)}. Delayed.</span><button type="button" className="btn ghost" onClick={() => k('entry')(String(last.px))}>Use it</button></p>}
    <div className="field"><label className="lbl" htmlFor="qty">3 · Position size (computed)</label><input id="qty" readOnly value={c.computedQty != null ? String(c.computedQty) : '—'} aria-readonly="true" /><span className="hint">Account × risk % ÷ (entry − stop). You cannot type here. {c.computedQty != null && book.rules && `That is ${rupee(book.rules.accountSize * (num(f.risk) ?? 0) / 100)} at risk.`}</span>
      <Toggle label="Override the size (a reason is required and saved with the trade)" checked={f.over} onChange={(v) => setF((x) => ({ ...x, over: v }))} />
      {f.over && <><TextField id="oq" label="Override quantity (whole shares)" inputMode="numeric" value={f.qty} onChange={k('qty')} /><TextField id="or" label="Why are you overriding?" value={f.reason} onChange={k('reason')} /></>}</div>
    <PreCommit f={f} rules={book.rules} />
    <p id="gate-missing" className="small" aria-live="polite">{c.ok ? `Ready: ${c.qty} shares, stop ₹${f.stop} attached.` : `Needed before you can enter: ${c.missing.join(', ')}.`}{c.error ? ' ' + c.error : ''}</p>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="btn" type="submit" disabled={!c.ok} aria-disabled={!c.ok}>4 · Enter paper trade with stop attached</button></form>);
}
function Review({ trade, onDone }: { trade: GateTrade; onDone: (r: 'skip' | { setupQuality: number; emotion: number; followedPlan: boolean }) => void }) {
  const [q, setQ] = useState(0), [e, setE] = useState(0), [p, setP] = useState<boolean | null>(null);
  const Scale = ({ v, set, label }: { v: number; set: (n: number) => void; label: string }) => (<div className="field" role="group" aria-label={label}><span className="lbl">{label}</span><div className="row">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="chip" aria-pressed={v === n} onClick={() => set(n)}>{n}</button>)}</div></div>);
  return (<Dialog.Root open onOpenChange={(o) => { if (!o) onDone('skip'); }}><Dialog.Portal><Dialog.Backdrop className="backdrop" /><Dialog.Popup className="dlg popup"><Dialog.Title render={<h3 />}>Review {trade.symbol}</Dialog.Title><Dialog.Description className="small muted">Three quick fields. Skipping is allowed; skips are counted and shown in your journal.</Dialog.Description>
    <Scale v={q} set={setQ} label="Setup quality (1 poor – 5 excellent)" /><Scale v={e} set={setE} label="Emotion while holding (1 calm – 5 stressed)" />
    <div className="field" role="group" aria-label="Followed the plan"><span className="lbl">Did you follow your plan?</span><div className="row"><button type="button" className="chip" aria-pressed={p === true} onClick={() => setP(true)}>Yes</button><button type="button" className="chip" aria-pressed={p === false} onClick={() => setP(false)}>No</button></div></div>
    <div className="row"><button className="btn" disabled={!q || !e || p === null} onClick={() => onDone({ setupQuality: q, emotion: e, followedPlan: p! })}>Save review</button><button className="btn ghost" onClick={() => onDone('skip')}>Skip (counted)</button></div></Dialog.Popup></Dialog.Portal></Dialog.Root>);
}
/** Where an open paper trade stands now: the delayed price, the result in R as the ledger works it out, and where that sits between stop and target. */
function Now({ t, m, use }: { t: GateTrade; m?: Mark; use: (v: string) => void }) {
  if (!m) return <p className="small muted">No price to mark it with yet.</p>;
  const r = tradeResult(t, m.px), at = Math.max(0, Math.min(100, ((m.px - t.stop) / (t.target - t.stop)) * 100)), into = Math.max(0, Math.min(100, ((t.entry.price - t.stop) / (t.target - t.stop)) * 100));
  return (<div className="gate-now"><span className="gate-wire" aria-hidden="true" ref={(n) => { n?.style.setProperty('--at', at + '%'); n?.style.setProperty('--in', into + '%'); }}><u /><i /></span>
    <p className="small"><b>₹{m.px.toLocaleString('en-IN')}</b> · {r.r != null && <b className={r.total >= 0 ? 'up' : 'down'}>{signedR(r.r)}</b>} · {seen(m.t)}, delayed</p>
    {m.px <= t.stop && <p className="small down">At or below your stop of ₹{t.stop}.</p>}{m.px >= t.target && <p className="small up">At or above your target of ₹{t.target}.</p>}
    <button type="button" className="btn ghost" onClick={() => use(String(m.px))}>Exit at this price</button></div>);
}
/** What is open comes first once anything is; the entry form (children) sits between the open trades and the closed ones. */
function Positions({ book, set, children }: { book: Book; set: (b: Book) => void; children?: ReactNode }) {
  const [px, setPx] = useState<Record<string, string>>({}); const [reviewing, setReviewing] = useState<string | null>(null); const [parent] = useAutoAnimate(); const [parent2] = useAutoAnimate(); const [err, setErr] = useState('');
  const marks = useMarks(book.trades.filter((t) => !t.exit).map((t) => t.symbol));
  const open = book.trades.filter((t) => !t.exit), closed = book.trades.filter((t) => t.exit).slice().reverse();
  return (<>{open.length === 0 && children}
    <div className="card"><div className="card-head"><h2>Open positions</h2><span className="stamp">n = {open.length} · simulated</span></div>{open.length === 0 && <p className="muted">Nothing open. Sitting out is a position.</p>}
      <ul ref={parent} className="rules">{open.map((t) => (<li className="rule" key={t.id}><span /><div><strong>{t.symbol}</strong> · {t.qty} sh @ ₹{t.entry.price}<div className="small muted">Stop ₹{t.stop} attached · target ₹{t.target} · {t.setup}{t.qtyOverrideReason ? ` · size override: ${t.qtyOverrideReason}` : ''}</div><Now t={t} m={marks[t.symbol]} use={(v) => setPx({ ...px, [t.id]: v })} /></div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); const v = num(px[t.id] ?? ''); if (v == null) { setErr('Enter a real exit price.'); return; } const r = closeTrade(book, t.id, v, today); setErr(r.error ?? ''); set(r.book); if (!r.error) setReviewing(t.id); }}><input aria-label={`Exit price for ${t.symbol}`} inputMode="decimal" placeholder="Exit ₹" value={px[t.id] ?? ''} onChange={(e) => setPx({ ...px, [t.id]: e.target.value })} /><button className="btn ghost">Close</button></form></li>))}</ul>{err && <p className="err" role="alert">{err}</p>}</div>
    {open.length > 0 && children}
    <div className="card"><div className="card-head"><h2>Closed trades</h2><span className="stamp">n = {closed.length} · nothing here can be deleted</span></div>{closed.length === 0 && <p className="muted">No closed trades yet.</p>}
      <ul ref={parent2} className="rules">{closed.map((t) => { const r = tradeResult(t, null); return (<li className="rule" key={t.id}><span className={r.total >= 0 ? 'up' : 'down'}>{r.total >= 0 ? '+' : '−'}</span><div><strong>{t.symbol}</strong> · exit ₹{t.exit!.price} on {t.exit!.date}{t.ruleBreak && <> · <span className="pill fail">rule break: exited below the stop</span></>}<div className="small muted">{t.review ? `Review: setup ${t.review.setupQuality}/5, emotion ${t.review.emotion}/5, followed plan: ${t.review.followedPlan ? 'yes' : 'no'}` : t.reviewSkipped ? 'Review skipped (counted)' : <button className="btn ghost" onClick={() => setReviewing(t.id)}>Add review</button>}</div></div><span className="val">{rupee(r.total)}<br />{r.r != null ? `${r.r > 0 ? '+' : r.r < 0 ? '−' : ''}${Math.abs(r.r)} R` : ''}</span></li>); })}</ul></div>
    {reviewing && book.trades.find((t) => t.id === reviewing) && !book.trades.find((t) => t.id === reviewing)!.review && !book.trades.find((t) => t.id === reviewing)!.reviewSkipped && <Review trade={book.trades.find((t) => t.id === reviewing)!} onDone={(r) => { set(reviewTrade(book, reviewing, r)); setReviewing(null); }} />}</>);
}
function Curve({ title, pts }: { title: string; pts: { date: string; v: number }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!ref.current || pts.length < 2) return; const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    const u = new uPlot({ width: ref.current.clientWidth || 300, height: 180, cursor: { show: true, drag:{ x:false,y:false } }, legend: { show: false }, scales: { x: { time: false } }, axes: [{ stroke: css('--ink-muted'), grid: { stroke: css('--hairline') } }, { stroke: css('--ink-muted'), grid: { stroke: css('--hairline') } }], series: [{}, { stroke: css('--ink'), width: 2 }] }, [pts.map((_, i) => i), pts.map((p) => p.v)], ref.current);
    return () => u.destroy(); }, [pts]);
  const dd = maxDrawdown(pts);
  return (<div className="card"><div className="card-head"><h3>{title}</h3><span className="stamp">n = {pts.length} · as of {pts.at(-1)?.date ?? today}</span></div>{pts.length < 2 ? <div className="chart-empty"><p>{pts.length === 0 ? 'No trades in this group yet.' : 'One trade is not a curve yet.'}</p></div> : <div ref={ref} className="chart sm" role="img" aria-label={`${title}: cumulative paper P&L over ${pts.length} trades`} />}
    <p className="small">Cumulative result {rupee(pts.at(-1)?.v ?? 0)} · deepest drawdown {rupee(dd)}</p><p className="sim">Simulated — not real returns</p></div>);
}
function Journal({ book }: { book: Book }) {
  const j = journal(book); const badges = processBadges(book, today);
  return (<>{book.trades.length === 0 && <div className="card"><h2>Nothing to review yet</h2><p className="small muted">The journal fills in from your own paper trades: record one in the Trade tab, close it, and its review — setup quality, emotion, whether you followed your plan — lands here, counted whether you answer it or skip it.</p><p><a className="btn ghost" href="#entry">Record your first paper trade</a></p></div>}<div className="card"><h2>Followed the plan</h2><div className="stat"><span className="v" data-track="plan-pct">{j.planPct == null ? '—' : j.planPct + '%'}</span><span className="n">of {j.assessed} assessed trades (n = {j.assessed})</span>{j.assessed < 30 && <span className="honest">n = {j.assessed} — too few to conclude anything</span>}<span className="stamp">as of {today} · {j.skipped} {j.skipped === 1 ? 'review' : 'reviews'} skipped (counted) · {j.closed - j.assessed - j.skipped > 0 ? `${j.closed - j.assessed - j.skipped} not yet reviewed` : 'all reviewed or skipped'}</span></div>
      <p className="small muted">Plan adherence sits above profit and loss on purpose. A trade counts as following the plan only if you said so in the review and did not exit below your own stop.</p></div>
    <div className="grid g3"><div className="card stat"><span className="label">Mistake cost</span><span className="v down">{rupee(-j.mistakeCost)}</span><span className="n">lost on trades tagged as rule breaks · n = {j.closed - j.followed}</span><span className="sim">Simulated — not real returns</span></div>
      <div className="card stat"><span className="label">Profit and loss, after charges</span><span className="v">{rupee(j.pnl)}</span><span className="n">n = {j.closed} closed</span><span className="sim">Simulated — not real returns</span></div>
      <div className="card stat"><span className="label">Process</span>{badges.length ? <ul>{badges.map((b) => <li key={b}>{b}</li>)}</ul> : <span className="small muted">Nothing earned yet. Process behaviours only: reviews done, rules followed, a locked day sat out.</span>}</div></div>
    <div className="grid g2"><Curve title="Trades that followed the plan" pts={j.planCurve} /><Curve title="Trades that broke the plan" pts={j.breakCurve} /></div>
    <p className="stamp">Both curves are drawn from your own paper book, stored only in this browser.</p></>);
}
function RulesView({ book, set }: { book: Book; set: (b: Book) => void }) {
  const r = book.rules; const [f, setF] = useState({ acct: String(r?.accountSize ?? 500000), risk: String(r?.riskPct ?? 1), loss: String(r?.dailyLossLimit ?? 3000), max: String(r?.maxTradesPerDay ?? 3), text: r?.ruleText ?? '', strict: !!r?.strictUntil, until: r?.strictUntil ?? '' });
  const [msg, setMsg] = useState(''); const k = (key: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [key]: v }));
  const next: Rules | null = (num(f.acct) && num(f.risk) != null && num(f.loss) != null && num(f.max)) ? { accountSize: num(f.acct)!, riskPct: num(f.risk)!, dailyLossLimit: num(f.loss)!, maxTradesPerDay: Math.floor(num(f.max)!), ruleText: f.text.trim(), strictUntil: f.strict && f.until ? f.until : null, setOn: r?.setOn ?? today } : null;
  const ok = !!next && next.ruleText.length >= 10 && next.riskPct > 0 && next.riskPct <= 5 && next.dailyLossLimit > 0 && next.maxTradesPerDay >= 1;
  return (<form className="card" onSubmit={(e) => { e.preventDefault(); if (!ok || !next) return; const can = canEditRules(book, today, next); if (!can.ok) { setMsg(can.why!); return; } set({ ...book, rules: next }); setMsg('Saved. These are your rules.'); }}>
    <h2>Your account rules</h2><p className="muted">Set these while calm. When a limit is hit, the terminal locks until the next session and shows your own words back to you.</p>
    <TextField id="acct" label="Paper account size (₹)" inputMode="numeric" value={f.acct} onChange={k('acct')} /><TextField id="rrisk" label="Risk per trade (% of account, 0–5)" inputMode="decimal" value={f.risk} onChange={k('risk')} />
    <TextField id="loss" label="Daily loss limit (₹)" hint="When realised losses today reach this, the terminal locks." inputMode="numeric" value={f.loss} onChange={k('loss')} /><TextField id="max" label="Maximum new trades per day" inputMode="numeric" value={f.max} onChange={k('max')} />
    <div className="field"><label className="lbl" htmlFor="rt">Your rule, in your own words</label><textarea id="rt" value={f.text} onChange={(e) => k('text')(e.target.value)} placeholder="For example: Two losses in a day and I close the laptop." /><span className="hint">At least 10 characters. This is quoted back to you on the lock screen.</span></div>
    <Toggle label="Strict mode" checked={f.strict} onChange={(v) => setF((x) => ({ ...x, strict: v }))} hint="While strict mode is on, these rules can be tightened but not loosened. It is a self-commitment device in your browser. Clearing site data or using another device bypasses it." />
    {f.strict && <TextField id="until" type="date" label="Strict until" value={f.until} onChange={k('until')} />}
    {msg && <p role="status" className="small">{msg}{msg.startsWith('Saved') && <> <a href="#entry">Now check a paper trade</a></>}</p>}
    {!ok && <p className="small muted" id="rules-why">{!next ? 'Fill in every number above to save.' : next.ruleText.length < 10 ? `Write your rule in your own words above (at least 10 characters; ${next.ruleText.length} so far) to save. The other fields already hold sensible starting values.` : next.riskPct <= 0 || next.riskPct > 5 ? 'Risk per trade must be more than 0% and at most 5%.' : next.dailyLossLimit <= 0 ? 'The daily loss limit must be more than ₹0.' : 'At least one new trade a day is needed.'}</p>}
    <button className="btn" disabled={!ok} aria-describedby={ok ? undefined : 'rules-why'}>Save rules</button></form>);
}
function Backup({ book, set }: { book: Book; set: (b: Book) => void }) {
  return (<div className="card"><h3>Your book is stored only in this browser</h3><p className="small muted">{storageWorks() ? 'Clearing site data removes it. Download a copy now and then.' : 'This browser blocked storage: nothing you enter will be kept. Download a copy before leaving.'}</p><div className="row"><button className="btn ghost" id="gate-download-book" onClick={() => download(`rulebook-book-${today}.json`, book)}>Download my book</button>
    <label className="btn ghost">Load a saved book<input type="file" accept="application/json" hidden onChange={async (e) => { const t = await e.target.files?.[0]?.text(); try { const b = JSON.parse(t ?? ''); if (b?.schema === 'rulebook-book/1' && Array.isArray(b.trades)) set(b); } catch { /* ignore a bad file */ } }} /></label></div></div>);
}
const VIEWS: [string, string][] = [['entry', 'Trade'], ['journal', 'Journal'], ['rules', 'Rules']];
const fromHash = () => { const h = location.hash.slice(1); return h === 'journal' || h === 'rules' ? h : 'entry'; };
function App() {
  const [book, set] = useBook(); const [view, setView] = useState(fromHash()); useEffect(() => { const f = () => setView(fromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const go = (v: string) => { setView(v); history.replaceState(null, '', v === 'entry' ? location.pathname : '#' + v); };
  return (<div className="grid">{SEBI}<div className="tabbar" role="tablist" aria-label="The Gate">{VIEWS.map(([id, label]) => <button key={id} role="tab" id={`gate-tab-${id}`} aria-controls={`gate-panel-${id}`} tabIndex={view === id ? 0 : -1} aria-selected={view === id} onClick={() => go(id)} onKeyDown={(e) => {
        const i = VIEWS.findIndex(([key]) => key === id);
        const next = { ArrowLeft: (i+2)%3, ArrowRight: (i+1)%3, Home: 0, End: 2 }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        const key = VIEWS[next][0];
        go(key);
        document.getElementById(`gate-tab-${key}`)?.focus();
      }}>{label}</button>)}</div>
    {VIEWS.map(([id]) => <section key={id} role="tabpanel" id={`gate-panel-${id}`} aria-labelledby={`gate-tab-${id}`} hidden={view !== id}>{view === id && <>{id === 'entry' && <Positions book={book} set={set}><Entry key="entry" book={book} set={set} /></Positions>}{id === 'journal' && <Journal book={book} />}{id === 'rules' && <RulesView book={book} set={set} />}</>}</section>)}<Backup book={book} set={set} /></div>);
}
const el = document.getElementById('gate-root'); if (el) createRoot(el).render(<App />);
export { emptyBook };

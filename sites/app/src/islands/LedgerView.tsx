import { useState } from 'react';
import { useLedger, todayIso } from '../lib/client/device.ts';
import { addOutcome, verifyChain, type Decision, type Ledger } from '../lib/ledger/schema.ts';
import { exportText, importText } from '../lib/ledger/store.ts';
import { Loading, ErrorBox, StateBox, dayLabel } from './ui.tsx';
/* Prove: your locked decisions, newest first, each with its evening outcome or the form to add it. Export and import live here. */
function OutcomeForm({ d, onSave }: { d: Decision; onSave: (o: { followed: boolean; closed: boolean; note: string }) => string | null }) {
  const [followed, setF] = useState<boolean | null>(null);
  const [closed, setC] = useState(d.action === 'sit-out');
  const [note, setN] = useState('');
  const [err, setErr] = useState<string | null>(null);
  return (
    <form className="field" onSubmit={(e) => { e.preventDefault(); if (followed == null) { setErr('Say whether you followed your rules.'); return; } setErr(onSave({ followed, closed, note })); }}>
      <span>Evening outcome</span>
      <div className="choice">
        <label><input type="radio" name={`f-${d.id}`} checked={followed === true} onChange={() => setF(true)} />Followed my rules</label>
        <label><input type="radio" name={`f-${d.id}`} checked={followed === false} onChange={() => setF(false)} />Broke a rule</label>
      </div>
      {d.action === 'paper-take' && <label className="check"><input type="checkbox" checked={closed} onChange={(e) => setC(e.target.checked)} /><span>Closed on paper today</span></label>}
      <input value={note} onChange={(e) => setN(e.target.value)} placeholder="One line: what happened, in process terms" maxLength={280} aria-label="Outcome note" />
      {err && <ul className="trips"><li><b>Not saved</b>{err}</li></ul>}
      <div className="btns"><button className="btn primary" type="submit">Add outcome</button></div>
    </form>
  );
}
export default function LedgerView() {
  const { view, commit } = useLedger();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState<Ledger | null>(null);
  const [chain, setChain] = useState<string | null>(null);
  if (view.phase === 'loading') return <Loading lines={5} hold="ledger" />;
  const L = view.ledger;
  const doExport = () => {
    const blob = new Blob([exportText(L, todayIso())], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `writbook-ledger-${todayIso().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg({ ok: true, text: 'Export saved to your downloads. Keep it somewhere safe; it is the only copy off this device.' });
  };
  const doImport = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 2_000_000) { setMsg({ ok: false, text: 'That file is larger than any ledger export.' }); return; }
    const r = await importText(await f.text());
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
    setPending(r.ledger);
    setMsg({ ok: true, text: `The file holds ${r.ledger.decisions.length} locked decisions and ${r.ledger.outcomes.length} outcomes, and its seals check out.` });
  };
  const importBlock = (
    <section className="sec" id="import">
      <p className="eyebrow">Export and load</p>
      <p className="note">Your ledger lives only in this browser. Export a copy now and then; load one to move devices.</p>
      <div className="btns">
        {view.phase !== 'error' && <button className="btn" type="button" onClick={doExport}>Export my ledger</button>}
        <label className="btn">Load an export<input className="sr" type="file" accept="application/json,.json" onChange={(e) => doImport(e.target.files?.[0])} /></label>
      </div>
      {msg && <p className={msg.ok ? 'ok-msg' : 'err-msg'}>{msg.text}</p>}
      {pending && (
        <div className="btns">
          <button className="btn primary" type="button" onClick={() => { if (commit(pending)) { setPending(null); setMsg({ ok: true, text: 'Loaded. This file now replaces the ledger on this device.' }); } }}>Replace this device's ledger with the file</button>
          <button className="btn quiet" type="button" onClick={() => { setPending(null); setMsg(null); }}>Cancel</button>
        </div>
      )}
    </section>
  );
  if (view.phase === 'error') return <><ErrorBox error={view.error} />{importBlock}</>;
  if (!L.decisions.length) return (
    <>
      <StateBox eyebrow="Nothing locked yet" title="Your ledger starts with your first decision">
        <p>{L.rulebook ? 'Lock a paper decision, or a sit-out. Each one is sealed with the time and a fingerprint of what you wrote.' : 'Write your rulebook first, then lock a paper decision.'}</p>
        <div className="btns"><a className="btn primary" href={L.rulebook ? '/decide/lock/' : '/decide/start/'}>{L.rulebook ? 'Lock a decision' : 'Answer three questions'}</a></div>
      </StateBox>
      {L.imported.length > 0 && <section className="sec"><p className="eyebrow">Copied from your earlier apps</p><ul className="rows">{L.imported.map((i) => <li key={i.key}><span className="mono">{i.key}</span><span className="num">{i.unreadable ? 'unreadable, kept as is' : `${i.items ?? 0} items`}</span></li>)}</ul></section>}
      {importBlock}
    </>
  );
  const save = (d: Decision) => (o: { followed: boolean; closed: boolean; note: string }) => {
    try { if (!commit(addOutcome(L, { decisionId: d.id, ...o }, todayIso()))) return 'This device did not keep it.'; return null; }
    catch (e) { return e instanceof Error ? e.message : String(e); }
  };
  return (
    <>
      <section className="sec">
        <p className="eyebrow">{L.decisions.length} locked · {L.outcomes.length} outcomes</p>
        <ol className="rows">
          {[...L.decisions].reverse().map((d) => {
            const outs = L.outcomes.filter((o) => o.decisionId === d.id);
            const closed = outs.some((o) => o.closed);
            return (
              <li key={d.id}>
                <span>
                  <span className="tag">{dayLabel(d.day)} · {d.action === 'sit-out' ? 'Sat out' : 'On paper'} · {d.id}</span><br />
                  <b>{d.symbol}</b> <span className="note">{d.reason}</span>
                </span>
                <span className="num">{d.level != null ? `level ${d.level}` : ''}</span>
                <span className="d">
                  {outs.map((o) => <span key={o.id} className="num">{dayLabel(o.day)}: {o.followed ? 'followed my rules' : 'broke a rule'}{o.closed ? ', closed' : ''}{o.note ? ` · ${o.note}` : ''}<br /></span>)}
                  {!closed && !(d.action === 'sit-out' && outs.length) && <OutcomeForm d={d} onSave={save(d)} />}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="btns"><button className="btn quiet" type="button" onClick={async () => { const v = await verifyChain(L); setChain(v.ok ? `All ${L.decisions.length} seals check out.` : `Decision ${v.at + 1} does not match its seal.`); }}>Check the seals</button></div>
        {chain && <p className="note" aria-live="polite">{chain}</p>}
      </section>
      {importBlock}
    </>
  );
}

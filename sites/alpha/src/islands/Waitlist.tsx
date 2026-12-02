import { useEffect, useId, useState } from 'react';
/** The Pro waitlist form. It asks the server whether the list is open first and never shows a success the server did not send. A hidden
 *  field catches form-filling bots. Same contract as before (/api/waitlist). */
type S = { kind: 'idle' | 'busy' | 'ok' | 'err' | 'closed'; text?: string };
const DONE: Record<string, string> = { confirmed: 'Confirmed. Your place is held; you will get one email when Pro opens.', unsubscribed: 'Done. Your address has been deleted from the waitlist.', invalid: 'That link is no longer valid. If you joined again later, use the newest email.' };
export default function Waitlist() {
  const id = useId(); const [email, setEmail] = useState(''); const [hp, setHp] = useState(''); const [st, setSt] = useState<S>({ kind: 'idle' }); const [open, setOpen] = useState<boolean | null>(null); const [done, setDone] = useState<string | null>(null);
  useEffect(() => { const w = new URLSearchParams(location.search).get('waitlist'); if (w && DONE[w]) setDone(DONE[w]); fetch('/api/waitlist', { cache: 'no-store' }).then((r) => r.json()).then((d) => setOpen(!!d.open), () => setOpen(false)); }, []);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (st.kind === 'busy') return; setSt({ kind: 'busy' });
    try { const r = await fetch('/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, source: 'pro', referrer: document.referrer || null, website: hp }) }); const d = await r.json().catch(() => ({}));
      if (r.ok && d.ok) { setSt({ kind: 'ok', text: d.message }); setEmail(''); } else setSt({ kind: r.status === 503 ? 'closed' : 'err', text: d.error ?? 'Something went wrong. Nothing was stored.' }); } catch { setSt({ kind: 'err', text: 'Could not reach the server. Nothing was stored.' }); } };
  return <>{done && <p className="note-ok" role="status">{done}</p>}
    {open === false && st.kind !== 'ok' ? <p role="status"><b>The waitlist opens shortly.</b> Sign-ups are not being taken yet, so nothing can be stored.</p> :
    <form className="wl" onSubmit={submit} noValidate><label htmlFor={`${id}-e`} className="sr-only">Email address</label>
      <input id={`${id}-e`} className="field" type="email" inputMode="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" disabled={open === null} aria-describedby={`${id}-s`} />
      <input className="wl-hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} />
      <button type="submit" className="btn dark" disabled={open === null || st.kind === 'busy' || email.trim().length < 5}>{st.kind === 'busy' ? 'Joining…' : 'Join the waitlist'}</button>
      <p id={`${id}-s`} role="status" className="asof">{st.text ?? ''}</p></form>}</>;
}

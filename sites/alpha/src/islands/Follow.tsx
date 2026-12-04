import { useEffect, useState } from 'react';
/** Follow a company: adds it to "alpha-watchlist" (the old Alpha's key and shape, a JSON array of symbols). Kept in this browser only. */
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem('alpha-watchlist') ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
export default function Follow({ sym }: { sym: string }) {
  const [on, setOn] = useState<boolean | null>(null); const [err, setErr] = useState(false);
  useEffect(() => setOn(read().includes(sym)), [sym]);
  const toggle = () => { const l = read(); const next = l.includes(sym) ? l.filter((s) => s !== sym) : [...l, sym]; try { localStorage.setItem('alpha-watchlist', JSON.stringify(next)); setOn(next.includes(sym)); setErr(false); } catch { setErr(true); } };
  return <><button type="button" className={`btn ${on ? '' : 'primary'}`} aria-pressed={!!on} onClick={toggle} disabled={on === null}>{on ? 'Following' : 'Follow'}</button>{err && <span className="asof" role="status">This browser is blocking storage, so the list cannot be saved.</span>}</>;
}

import { useEffect, useState } from 'react';
import { subscribeLive, quoteStamp, type LiveState } from './live.ts';
import { useQuoteGlow } from './quote-effect.ts';

/** The companies you follow (localStorage "alpha-watchlist", a JSON array of symbols: the same key and shape as the old Alpha, so nobody's
 *  list is lost), each with its day change from /field.json at the same close. Nothing leaves this browser. */
type FieldRow = [string, number, number | null, number | null];
const slug = (s: string) => s.toUpperCase().replace(/&/g, '_');
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem('alpha-watchlist') ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } };
const sgn = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
/* The day's move, ticking like every other live figure (9 Dec 2026): a new delayed quote for the same name glows and arrives
   from the side it moved toward (base.css .glow). The field's published move never glows: it is not a tick. */
function Move({ sym, ch, at }: { sym: string; ch: number; at: number | null }) {
  const ref = useQuoteGlow({ id: sym, name: sym, group: '', prefix: '', dp: 2, price: at == null ? null : ch, at });
  return <span ref={ref}>{sgn(ch)}</span>;
}
export default function YourNames() {
  const [list, setList] = useState<string[] | null>(null); const [field, setField] = useState<{ sectors: string[]; rows: FieldRow[] } | null>(null);
  useEffect(() => { setList(read()); const sync = (e: StorageEvent) => { if (e.key === 'alpha-watchlist' || e.key === null) setList(read()); }; window.addEventListener('storage', sync); return () => window.removeEventListener('storage', sync); }, []);
  useEffect(() => { if (list && list.length) fetch('/field.json').then((r) => r.json()).then(setField).catch(() => setField(null)); }, [list?.length]);
  const [live, setLive] = useState<LiveState | null>(null);
  useEffect(() => { const off = subscribeLive(setLive, document.documentElement.dataset.asof ?? null); return () => { off(); }; }, []);
  if (list === null) return <div className="panel pad" aria-busy="true"><p className="asof">Reading your list.</p></div>;
  if (!list.length) return (
    <div className="panel pad empty">
      <p>Follow a company from its page and its day appears here, beside the market’s.</p>
      <a className="btn" href="/screen/">Find companies to follow</a>
    </div>
  );
  const by = new Map((field?.rows ?? []).map((r) => [r[0], r] as const));
  return (
    <section className="panel" aria-label="Companies you follow">
      <header><h3 className="t-heading">{list.length} followed</h3><a className="asof" href="/desk/">Open your desk</a></header>
      <ul className="rows" role="list">{list.slice(0, 12).map((sym) => { const r = by.get(sym); const lq = live?.fresh ? live.quotes.get(sym) : undefined; const ch = lq ? lq.pct : r?.[3] ?? null; return <li key={sym}><a href={`/company/${slug(sym)}/`}><b>{sym}</b><small>{r ? field!.sectors[r[1]] : field ? 'Not in today’s screen' : ''}</small></a><span className={`num ${ch == null ? 'flat' : ch > 0 ? 'up' : ch < 0 ? 'down' : 'flat'}`}>{ch == null ? <span className="empty-cell">No move published</span> : <Move sym={sym} ch={ch} at={lq?.pct != null ? lq.t : null} />}{lq?.pct != null && <small className="asof">Delayed · {quoteStamp(lq.t)}</small>}</span></li>; })}</ul>
    </section>
  );
}

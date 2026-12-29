/* Alpha's smarter home (29 Dec 2026, owner: "modern, smarter … information in nutshells … unique information … no
   duplicacies"). Two parts:
   - ScoreMap: every company on the screen placed by its 0–100 screen score (across) and today's move (up and down), with
     your names marked. The four corners are counted and each opens its list: high score rising, high score falling, low score
     rising, low score falling. It joins Alpha's own score to the live tape, which neither Radar nor the books show.
   - BooksStrip: the two paper books in one line each (ledger total, today's live move), the full brief one tap away. It
     replaces the long two-book card; the full figures stay on each book's own page.
   Reading lists, not advice. Geometry is SVG attributes in percent. */
import { useMemo, useState } from 'react';
import { BookBrief, type Brief, type LiveBook } from '@askakshay/ui/components/PnlBrief.tsx';
import { Chg, fmt } from '@askakshay/ui/app-kit/ui';
import { quoteOf, type LiveQ, type Stock } from './rules.ts';

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
type Corner = 'hr' | 'hf' | 'lr' | 'lf';
const CORNERS: [Corner, string, string][] = [
  ['hr', 'High score, rising', 'Score 60 or more and up today'], ['hf', 'High score, falling', 'Score 60 or more and down today'],
  ['lr', 'Low score, rising', 'Score under 40 and up today'], ['lf', 'Low score, falling', 'Score under 40 and down today'],
];
const cornerOf = (comp: number, pct: number): Corner | null => (comp >= 60 ? (pct > 0 ? 'hr' : pct < 0 ? 'hf' : null) : comp < 40 ? (pct > 0 ? 'lr' : pct < 0 ? 'lf' : null) : null);

export function ScoreMap({ stocks, live, watch, open, stamp }: { stocks: Stock[]; live: Map<string, LiveQ>; watch: string[]; open: (s: string) => void; stamp: string | null }) {
  const [at, setAt] = useState<Corner | null>(null);
  const pts = useMemo(() => stocks.flatMap((s) => { const q = quoteOf(s, live.get(s.sym)); return fin(s.comp) && fin(q.pct) ? [{ s, comp: s.comp, pct: q.pct, live: q.live, mine: watch.includes(s.sym) }] : []; }), [stocks, live, watch]);
  if (pts.length < 20) return null;
  const lim = 6; // ±6% fills the height; larger moves sit on the edge
  const X = (c: number) => `${(2 + (Math.max(0, Math.min(100, c)) / 100) * 96).toFixed(2)}%`;
  const Y = (p: number) => `${(50 - (Math.max(-lim, Math.min(lim, p)) / lim) * 46).toFixed(2)}%`;
  const by = new Map<Corner, typeof pts>(); for (const p of pts) { const k = cornerOf(p.comp, p.pct); if (k) by.set(k, [...(by.get(k) ?? []), p]); }
  const list = at ? [...(by.get(at) ?? [])].sort((a, b) => (at === 'hr' || at === 'lr' ? b.pct - a.pct : a.pct - b.pct) || b.comp - a.comp).slice(0, 8) : [];
  const liveN = pts.filter((p) => p.live).length;
  const up = pts.filter((p) => p.pct > 0).length;
  const hiUp = by.get('hr')?.length ?? 0, hiAll = pts.filter((p) => p.comp >= 60).length;
  return (
    <section className="card nbx-map" aria-labelledby="h-scoremap">
      <div className="sec-head"><h2 id="h-scoremap">Score against today's move</h2><span className="muted nbx-n">{pts.length.toLocaleString("en-IN")}</span></div>
      <p className="nbx-lede">{hiAll ? <><b>{Math.round((hiUp / hiAll) * 100)}%</b> of high-score companies are up today, against <b>{Math.round((up / pts.length) * 100)}%</b> of all of them.</> : 'No company scores 60 or more today.'}</p>
      <svg className="nbx-svg" role="img" aria-label={`Companies by screen score and today's move. ${CORNERS.map(([k, t]) => `${t}: ${by.get(k)?.length ?? 0}`).join('. ')}.`}>
        <rect x="2%" y="4%" width="38.4%" height="46%" className="nbx-q" data-q="lr" /><rect x="59.6%" y="4%" width="38.4%" height="46%" className="nbx-q" data-q="hr" />
        <rect x="2%" y="50%" width="38.4%" height="46%" className="nbx-q" data-q="lf" /><rect x="59.6%" y="50%" width="38.4%" height="46%" className="nbx-q" data-q="hf" />
        <line x1="2%" x2="98%" y1="50%" y2="50%" className="nbx-zero" />
        {[40, 60].map((v) => <line key={v} x1={X(v)} x2={X(v)} y1="4%" y2="96%" className="nbx-grid" />)}
        {pts.map((p) => <circle key={p.s.sym} cx={X(p.comp)} cy={Y(p.pct)} r={p.mine ? 3.6 : 1.7} className="nbx-dot" data-tone={p.pct > 0 ? 'up' : p.pct < 0 ? 'down' : 'flat'} data-mine={p.mine || undefined} data-on={at && cornerOf(p.comp, p.pct) === at || undefined} />)}
        <text x="3%" y="11%" className="nbx-ax">+{lim}%</text><text x="3%" y="94%" className="nbx-ax">−{lim}%</text>
        <text x="97%" y="94%" textAnchor="end" className="nbx-ax">score 100</text><text x={X(50)} y="94%" textAnchor="middle" className="nbx-ax">50</text>
      </svg>
      <div className="nbx-corners" role="group" aria-label="Open a corner of the map">
        {CORNERS.map(([k, t, note]) => (
          <button key={k} type="button" data-q={k} aria-pressed={at === k} aria-controls="nbx-list" onClick={() => setAt(at === k ? null : k)} title={note}>
            <b>{(by.get(k)?.length ?? 0).toLocaleString('en-IN')}</b><span>{t}</span>
          </button>
        ))}
      </div>
      {at && <ol className="nbx-list" id="nbx-list" aria-label={CORNERS.find((c) => c[0] === at)![1]}>
        {list.map((p) => <li key={p.s.sym}><button type="button" onClick={() => open(p.s.sym)}>
          <span className="nbx-score">{Math.round(p.comp)}</span><span className="nbx-name"><b>{p.s.sym}</b><small>{p.s.sector ?? ''}</small></span><Chg v={p.pct} />
        </button></li>)}
        {!list.length && <li className="muted">No company sits in this corner today.</li>}
      </ol>}
      <p className="nbx-foot">{liveN === pts.length ? `Every move is a delayed quote${stamp ? `, ${stamp}` : ''}.` : liveN ? `${liveN.toLocaleString('en-IN')} on delayed quotes${stamp ? `, ${stamp}` : ''}; the rest on the screen's close.` : "Moves from the screen's latest close."} Large dots are your names. The score is the daily screen's 0–100 blend of quality, growth, value and trend: a reading list, not advice.</p>
    </section>
  );
}

const money = (v: number | null | undefined) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}₹${fmt.px(Math.abs(v), 0)}` : '—');
const tone = (v: number | null | undefined) => (!fin(v) ? 'flat' : v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
export function BooksStrip({ books, state, missing, live, open: market }: { books: Brief[]; state: 'loading' | 'ready' | 'failed'; missing: string[]; live: Record<string, LiveBook>; open: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="card pnl-brief nbx-books" aria-labelledby="nbx-books-h">
      <div className="sec-head"><h2 id="nbx-books-h">Paper books</h2><span className="muted">ledger close · live</span></div>
      {state === 'loading' && <p className="muted">Reading each book's own P&amp;L…</p>}
      {state === 'failed' && <p className="muted">The paper books did not answer. Their own pages still show the P&amp;L.</p>}
      {state === 'ready' && <ul className="nbx-book-rows">{books.map((b) => { const l = live[b.site]; const ok = l?.complete && fin(l.delta);
        return <li key={b.site} data-open={open === b.site || undefined}>
          <button type="button" aria-expanded={open === b.site} onClick={() => setOpen(open === b.site ? null : b.site)}>
            <span className="nbx-bk"><b>{b.name}</b><small>close of {b.asOf.slice(8, 10).replace(/^0/, '')} {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+b.asOf.slice(5, 7) - 1]}{b.reconciles ? ' · ties to its ledger' : ' · does not tie'}</small></span>
            <span className="nbx-bv"><b data-tone={tone(b.total)}>{money(b.total)}</b><small data-tone={ok ? tone(l!.delta) : undefined}>{ok ? `${money(l!.delta)} ${market ? 'today, live' : 'at last trades'}` : b.r != null ? `${b.r > 0 ? '+' : ''}${b.r.toFixed(2)}R` : b.share != null ? `${b.share > 0 ? '+' : ''}${b.share.toFixed(2)}%` : ''}</small></span>
          </button>
          {open === b.site && <BookBrief b={b} live={l ?? null} open={market} />}
        </li>; })}</ul>}
      {state === 'ready' && missing.length > 0 && <p className="muted">{missing.join(' and ')} did not answer just now.</p>}
      <p className="pb-foot">Paper portfolios, no real money. Each figure is the book's own published P&amp;L. Not advice.</p>
    </section>
  );
}

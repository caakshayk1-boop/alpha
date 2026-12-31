/* Alpha's smarter home (29 Dec 2026, owner: "modern, smarter … information in nutshells … unique information … no
   duplicacies"). Two parts:
   - ScoreMap: every company on the screen placed by its 0–100 screen score (across) and today's move (up and down), with
     your names marked. The four corners are counted and each opens its list: high score rising, high score falling, low score
     rising, low score falling. It joins Alpha's own score to the live tape, which neither Radar nor the books show.
   - BooksStrip: the two paper books in one line each (ledger total, today's live move), the full brief one tap away. It
     replaces the long two-book card; the full figures stay on each book's own page.
   Reading lists, not advice. Geometry is SVG attributes in percent. */
import { useEffect, useMemo, useRef, useState } from 'react';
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


/* ───────────────────────── The score radar (29 Dec 2026) ───────────────────────── */
/** Every company on one dial: the angle is its sector (each sector's wedge sized by its count), the distance from the centre its
 *  screen score (the centre is 100), the colour today's move and the size its market value. A sweep turns over the dial; tapping
 *  a sector opens its five best scores. A reading aid built from the screen and delayed quotes, not a recommendation. */
const TOP = 85; // a score of 85 or more sits at the centre; few companies score higher
const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return ((h >>> 0) % 10000) / 10000; };
const median = (a: number[]) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const SHORT: Record<string, string> = { 'Consumer Defensive': 'Staples', 'Consumer Cyclical': 'Cyclical', 'Basic Materials': 'Materials', 'Financial Services': 'Financial', 'Communication Services': 'Telecom', 'Real Estate': 'Property', Technology: 'Tech', Healthcare: 'Health' };
const short = (t: string) => SHORT[t] ?? t.replace(/ (Services|Goods|Equipment)$/, '').slice(0, 12);
export function ScoreRadar({ stocks, live, watch, open, stamp, market }: { stocks: Stock[]; live: Map<string, LiveQ>; watch: string[]; open: (s: string) => void; stamp: string | null; market: 'open' | 'closed' | 'unknown' }) {
  const [pick, setPick] = useState<string | null>(null);
  const [still, setStill] = useState(false);
  /* The sweep runs only while it means something (31 Dec 2026): while NSE trades, the card is on screen and the page is in view.
     Once the session closes the beam stops and rests on the strongest sector, so the dial points at its own headline. */
  const card = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = card.current; if (!el) return;
    let onScreen = true; const sync = () => setSeen(onScreen && document.visibilityState === 'visible');
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }) : null;
    io?.observe(el); document.addEventListener('visibilitychange', sync);
    return () => { io?.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, []);
  const trading = market === 'open';
  const model = useMemo(() => {
    const pts = stocks.flatMap((s) => { const q = quoteOf(s, live.get(s.sym)); return fin(s.comp) ? [{ s, comp: s.comp, pct: fin(q.pct) ? q.pct : null, live: q.live, mine: watch.includes(s.sym) }] : []; });
    const count = new Map<string, number>(); for (const p of pts) { const k = p.s.sector || 'Other'; count.set(k, (count.get(k) ?? 0) + 1); }
    const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k]) => k);
    const secOf = (p: (typeof pts)[number]) => (top.includes(p.s.sector || '') ? p.s.sector! : 'Other');
    const groups = [...top, 'Other'].map((k) => ({ k, pts: pts.filter((p) => secOf(p) === k) })).filter((g) => g.pts.length);
    const total = pts.length; let a0 = -Math.PI / 2;
    const wedges = groups.map((g) => { const span = (g.pts.length / total) * Math.PI * 2; const w = { ...g, a0, a1: a0 + span, med: median(g.pts.map((p) => p.comp)), up: g.pts.filter((p) => (p.pct ?? 0) > 0).length, moved: g.pts.filter((p) => p.pct != null).length }; a0 += span; return w; });
    const maxCap = Math.max(1, ...pts.map((p) => p.s.mcap ?? 0));
    const dots = wedges.flatMap((w) => w.pts.map((p) => {
      const a = w.a0 + (0.06 + hash(p.s.sym) * 0.88) * (w.a1 - w.a0); const r = 6 + ((TOP - Math.max(0, Math.min(TOP, p.comp))) / TOP) * 88;
      return { p, sec: w.k, x: 100 + Math.cos(a) * r, y: 100 + Math.sin(a) * r, size: 1.1 + Math.sqrt((p.s.mcap ?? 0) / maxCap) * 3.2 };
    }));
    const best = [...wedges].filter((w) => w.k !== 'Other' && w.pts.length >= 8).sort((a, b) => (b.med ?? 0) - (a.med ?? 0))[0] ?? null;
    return { pts, wedges, dots, best, liveN: pts.filter((p) => p.live).length };
  }, [stocks, live, watch]);
  if (model.pts.length < 20) return null;
  const R = (score: number) => 6 + ((TOP - Math.min(TOP, score)) / TOP) * 88;
  const arc = (a0: number, a1: number, r0: number, r1: number) => { const p = (a: number, r: number) => `${(100 + Math.cos(a) * r).toFixed(2)} ${(100 + Math.sin(a) * r).toFixed(2)}`; const big = a1 - a0 > Math.PI ? 1 : 0; return `M${p(a0, r0)} L${p(a0, r1)} A${r1} ${r1} 0 ${big} 1 ${p(a1, r1)} L${p(a1, r0)} A${r0} ${r0} 0 ${big} 0 ${p(a0, r0)}Z`; };
  const sel = pick ? model.wedges.find((w) => w.k === pick) ?? null : null;
  const list = sel ? [...sel.pts].sort((a, b) => b.comp - a.comp).slice(0, 5) : [];
  const leaders = [...model.pts].sort((a, b) => b.comp - a.comp).slice(0, 3).map((p) => p.s.sym);
  // At rest the beam's centre sits on the strongest sector (the beam is drawn 0.55 rad wide, ending straight up).
  const rest = model.best ? (((model.best.a0 + model.best.a1) / 2 + Math.PI / 2 + 0.275) * 180) / Math.PI : 0;
  const sweeping = trading && !still && seen;
  return (
    <section ref={card} className="card nbr" aria-labelledby="h-radar-score">
      <div className="sec-head"><h2 id="h-radar-score">Score radar</h2>{trading
        ? <button type="button" className="link nbr-pause" aria-pressed={still} onClick={() => setStill(!still)}>{still ? 'Start sweep' : 'Pause sweep'}</button>
        : <span className="muted nbr-pause">{market === 'closed' ? 'Session closed' : ''}</span>}</div>
      <p className="nbx-lede">{model.best ? <>The strongest sector by score is <b>{model.best.k}</b>, median <b>{Math.round(model.best.med ?? 0)}</b>, with {model.best.moved ? <><b>{Math.round((model.best.up / model.best.moved) * 100)}%</b> of it up today</> : 'no move yet today'}.</> : 'Every company by sector and score.'}</p>
      <svg className="nbr-svg" viewBox="-34 -12 268 224" role="img" aria-label={`${model.pts.length} companies by sector and screen score. ${model.wedges.map((w) => `${w.k}: ${w.pts.length}, median score ${Math.round(w.med ?? 0)}`).join('. ')}.`}>
        <circle cx="100" cy="100" r="94" className="nbr-ring" data-v="0" />{[80, 60, 40, 20].map((v) => <circle key={v} cx="100" cy="100" r={R(v)} className="nbr-ring" data-v={v} />)}
        {model.wedges.map((w) => <line key={w.k} x1="100" y1="100" x2={100 + Math.cos(w.a0) * 94} y2={100 + Math.sin(w.a0) * 94} className="nbr-spoke" />)}
        <g className={`nbr-sweep${sweeping ? '' : trading ? ' is-still' : ' is-rest'}`} style={trading ? undefined : { transform: `rotate(${rest.toFixed(1)}deg)` }}><path d={arc(-Math.PI / 2 - 0.55, -Math.PI / 2, 0, 94)} className="nbr-beam" /><line x1="100" y1="100" x2="100" y2="6" className="nbr-beam-edge" /></g>
        {sel && <path d={arc(sel.a0, sel.a1, 4, 95)} className="nbr-sel" />}
        {model.dots.map((d) => <circle key={d.p.s.sym} cx={d.x.toFixed(2)} cy={d.y.toFixed(2)} r={(d.p.mine ? d.size + 1.4 : d.size).toFixed(2)} className="nbr-dot" data-tone={d.p.pct == null ? 'flat' : d.p.pct > 0 ? 'up' : d.p.pct < 0 ? 'down' : 'flat'} data-mine={d.p.mine || undefined} data-dim={sel && d.sec !== sel.k || undefined} />)}
        {model.dots.filter((d) => leaders.includes(d.p.s.sym) || d.p.mine).slice(0, 6).map((d) => <text key={'t' + d.p.s.sym} x={(d.x + 4).toFixed(2)} y={(d.y + 2.5).toFixed(2)} className="nbr-tag">{d.p.s.sym}</text>)}
        {[80, 60, 40].map((v) => <text key={'r' + v} x="101.5" y={(100 - R(v) + 3).toFixed(2)} className="nbr-rv">{v}</text>)}
        {model.wedges.filter((w) => w.a1 - w.a0 >= 0.32 || pick === w.k).map((w) => { const m = (w.a0 + w.a1) / 2; const x = 100 + Math.cos(m) * 103, y = 100 + Math.sin(m) * 103 + 2.5; return (
          <text key={'l' + w.k} x={x.toFixed(2)} y={y.toFixed(2)} textAnchor={Math.cos(m) > 0.25 ? 'start' : Math.cos(m) < -0.25 ? 'end' : 'middle'} className="nbr-label" data-on={pick === w.k || undefined}>{short(w.k)}</text>
        ); })}
        {model.wedges.map((w) => <path key={'h' + w.k} d={arc(w.a0, w.a1, 0, 112)} className="nbr-hit" onClick={() => setPick(pick === w.k ? null : w.k)} />)}
      </svg>
      <div className="nbr-sectors" role="group" aria-label="Open a sector">
        {model.wedges.map((w) => <button key={w.k} type="button" aria-pressed={pick === w.k} onClick={() => setPick(pick === w.k ? null : w.k)}><span>{short(w.k)}</span><b>{Math.round(w.med ?? 0)}</b></button>)}
      </div>
      {sel && <ol className="nbx-list nbr-list" aria-label={`${sel.k}, best scores`}>
        <li className="nbr-list-h"><b>{sel.k}</b><span>{sel.pts.length} companies · median {Math.round(sel.med ?? 0)}{sel.moved ? ` · ${Math.round((sel.up / sel.moved) * 100)}% up today` : ''}</span></li>
        {list.map((p) => <li key={p.s.sym}><button type="button" onClick={() => open(p.s.sym)}>
          <span className="nbx-score">{Math.round(p.comp)}</span><span className="nbx-name"><b>{p.s.sym}</b><small>{p.s.name}</small></span>{p.pct != null ? <Chg v={p.pct} /> : <span className="muted">—</span>}
        </button></li>)}
      </ol>}
      <p className="nbx-foot">The nearer the centre, the higher the score: the rings mark 80, 60, 40 and 20. Each dot is a company, sized by market value and coloured by today's move. {model.liveN === model.pts.length ? `Every move is a delayed quote${stamp ? `, ${stamp}` : ''}.` : model.liveN ? `${model.liveN.toLocaleString('en-IN')} moves are delayed quotes${stamp ? `, ${stamp}` : ''}; the rest are from the screen's close.` : "Moves are from the screen's latest close."} The score is the daily screen's 0–100 blend of quality, growth, value and trend: a reading list, not advice.</p>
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

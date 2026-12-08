/* Tripwire, the app (Dec 2026): the same shape as the new Alpha — four tabs, a feed that ranks what needs a look,
   rolling figures, sheets for each name — over Tripwire's own nightly ledger. The ledger's figures are baked in at
   build (data.ts); the only live part is the delayed price from this site's /api/tick, which re-marks the open book
   between closes and says so. Paper only: nothing here is an order or advice. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Roll, Chart, Icon, Sheet, Spark, fmt, useMedia, useHydrated } from '@askakshay/ui/app-kit/ui';
import { liveR, track, near, bookLive, feed, fmtR, toneR, marketOpen, type TwData, type OpenPos, type Tick, type Card } from './logic.ts';

type Tab = 'today' | 'book' | 'record' | 'rules';
const TABS: { id: Tab; label: string; title: string; icon: string }[] = [
  { id: 'today', label: 'Today', title: 'Tonight', icon: 'today' },
  { id: 'book', label: 'Book', title: 'The book', icon: 'book' },
  { id: 'record', label: 'Record', title: 'The record', icon: 'record' },
  { id: 'rules', label: 'Rules', title: 'The rules', icon: 'rules' },
];
const MORE = [
  { href: '/overview/', label: 'Control room', note: 'The full night, every figure' },
  { href: '/edition/', label: 'Edition', note: 'The nightly write-up' },
  { href: '/engines/', label: 'Engines', note: 'Scorecards and funnels' },
  { href: '/rules/', label: 'Rule book', note: 'Every test, in words' },
  { href: '/book/', label: 'Open positions', note: 'Levels, ladders, charts' },
  { href: '/record/', label: 'Full record', note: 'Every close, traced' },
  { href: '/guardrails/', label: 'Guardrails', note: 'Your limits, on this device' },
  { href: '/desk/', label: 'Desk', note: 'Your notes and follows' },
  { href: '/method/', label: 'Method', note: 'How the record is kept' },
  { href: '/status/', label: 'Status', note: 'Feeds and freshness' },
  { href: '/privacy/', label: 'Privacy', note: 'What stays on this device' },
  { href: '/terms/', label: 'Terms', note: 'Paper only, not advice' },
];
const ENG_NAME: Record<string, string> = { ST: 'Short-Term', MOM: 'Momentum', QLT: 'Quality', LVT: 'Low volatility' };
const longDate = (d: string | null) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : '—');
const istTime = (s: number) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(s * 1000);
/* A mark's stamp: the time alone while the session is live, the day and time once it is over (the same form as Alpha's
   "last trade 8 Dec, 15:40 IST"), so a closed-market mark never reads as today's. */
const dayMonth = (d: string | null) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '—');
const markStamp = (s: number, live: boolean) => live ? `${istTime(s)} IST` : `${new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' }).format(s * 1000)}, ${istTime(s)} IST`;

function readHash(): { tab: Tab; sym: string | null } {
  const h = new URLSearchParams(location.hash.slice(1));
  const t = h.get('t') as Tab | null; const s = h.get('s');
  return { tab: TABS.some((x) => x.id === t) ? (t as Tab) : 'today', sym: s && /^[A-Z0-9&_.-]{1,20}$/.test(s) ? s : null };
}

/** The delayed live price for the open book, every 8 s while the market is open and the page is in view; once otherwise. */
function useTicks(syms: string[]) {
  const [ticks, setTicks] = useState<Record<string, Tick>>({});
  const [at, setAt] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [nifty, setNifty] = useState<Tick | null>(null);
  const key = syms.join(',');
  useEffect(() => {
    if (!key) return;
    let stop = false, timer = 0;
    const run = async () => {
      try {
        const r = await fetch(`/api/tick?s=${encodeURIComponent(key)}&i=1`, { headers: { accept: 'application/json' } });
        const j = await r.json();
        if (stop) return;
        if (j?.ok) {
          const out: Record<string, Tick> = {};
          for (const [s, q] of Object.entries<any>(j.quotes ?? {})) if (typeof q?.px === 'number') out[s] = { px: q.px, prev: typeof q.prev === 'number' ? q.prev : null, t: typeof q.pt === 'number' ? q.pt : null };
          setTicks(out); setFailed(false); setAt(typeof j.feed_t === 'number' ? j.feed_t : null);
          const n = j.pulse?.NIFTY; if (typeof n?.px === 'number') setNifty({ px: n.px, prev: typeof n.prev === 'number' ? n.prev : null, t: n.pt ?? null });
        } else setFailed(true);
      } catch { if (!stop) setFailed(true); }
      if (!stop && marketOpen(Date.now()) && document.visibilityState === 'visible') timer = window.setTimeout(run, 8000);
    };
    run();
    const vis = () => { if (document.visibilityState === 'visible') { window.clearTimeout(timer); run(); } };
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; window.clearTimeout(timer); document.removeEventListener('visibilitychange', vis); };
  }, [key]);
  return { ticks, at, failed, nifty };
}

export default function TwApp({ d }: { d: TwData }) {
  const [tab, setTab] = useState<Tab>('today');
  const [sym, setSym] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [finding, setFinding] = useState(false);
  const pushed = useRef(false);
  useEffect(() => {
    const read = () => { const h = readHash(); setTab(h.tab); setSym(h.sym); };
    read(); window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const go = useCallback((t: Tab) => { setTab(t); history.replaceState(null, '', t === 'today' ? location.pathname : `#t=${t}`); window.scrollTo({ top: 0 }); }, []);
  const open = useCallback((s: string) => { setSym(s); pushed.current = true; history.pushState(null, '', `#t=${tab}&s=${encodeURIComponent(s)}`); }, [tab]);
  const close = useCallback(() => { setSym(null); if (pushed.current) { pushed.current = false; history.back(); } else history.replaceState(null, '', tab === 'today' ? location.pathname : `#t=${tab}`); }, [tab]);

  const syms = useMemo(() => [...new Set(d.open.map((p) => p.sym))].sort(), [d.open]);
  const { ticks, at, failed, nifty } = useTicks(syms);
  const live = at != null && marketOpen(Date.now()) && Date.now() / 1000 - at < 20 * 60;
  const status = live ? 'Live' : 'Market closed';
  const active = TABS.find((t) => t.id === tab)!;
  const p = { d, ticks, open, go, live };

  return (
    <div className="hub tw" data-tab={tab}>
      <nav className="hub-rail" aria-label="Tripwire app">
        <a className="hub-mark" href="/"><span aria-hidden="true">T</span>Tripwire</a>
        {TABS.map((t) => (
          <button key={t.id} type="button" className="hub-tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </button>
        ))}
        <p className="hub-rail-label">More of Tripwire</p>
        <ul className="hub-more-rail">{MORE.slice(0, 8).map((m) => <li key={m.href}><a href={m.href}>{m.label}</a></li>)}<li><button type="button" onClick={() => setMore(true)}>Everything…</button></li></ul>
        <button type="button" className="hub-find-rail" onClick={() => setFinding(true)}><Icon name="search" size={18} /><span>Search names in the record</span></button>
      </nav>

      <main className="hub-main" id="main">
        <header className="hub-top">
          <div>
            <p className="hub-kicker"><span className="hub-live" data-on={live || undefined} />{status} · rules ran on the {dayMonth(d.asOf)} close{at ? <span className="hub-kicker-more"> · open trades marked {markStamp(at, live)}</span> : null}</p>
            <h1 className="hub-title">{active.title}</h1>
          </div>
          <div className="hub-actions">
            <button type="button" className="hub-find" onClick={() => setFinding(true)} aria-label="Search names in the record"><Icon name="search" /></button>
            <button type="button" className="hub-find hub-more-btn" onClick={() => setMore(true)} aria-label="More of Tripwire"><Icon name="grid" /></button>
          </div>
        </header>

        <div className="hub-view" key={tab}>
          {tab === 'today' && <Today {...p} nifty={nifty} />}
          {tab === 'book' && <Book {...p} />}
          {tab === 'record' && <Record {...p} />}
          {tab === 'rules' && <Rules {...p} />}
        </div>
        {failed && d.open.length > 0 && <p className="hub-note">Live prices could not be read just now; the book shows the last close. It will try again on its own.</p>}
        <p className="hub-foot">A paper record of three written rules: no orders, no money, not advice. Prices are delayed and unofficial. <a href="/method/">How the record is kept</a> · <a href="/privacy/">Privacy</a></p>
      </main>

      <aside className="hub-aside" aria-label="The open book, live">
        <section className="card"><div className="card-head"><h2>Open book</h2><span className="muted">{d.open.length} positions</span></div>
          <PosList {...p} compact /></section>
      </aside>

      <nav className="tabbar-m" aria-label="Tripwire app tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </button>
        ))}
      </nav>

      <Sheet open={!!sym} onClose={close} label={sym ?? 'Position'}>
        {sym && <PosSheet key={sym} sym={sym} {...p} />}
      </Sheet>
      <Sheet open={finding} onClose={() => setFinding(false)} label="Search names in the record">
        {finding && <Finder d={d} onPick={(s) => { setFinding(false); open(s); }} />}
      </Sheet>
      <Sheet open={more} onClose={() => setMore(false)} label="More of Tripwire">
        <div className="ss"><h2 className="ss-name">More of Tripwire</h2><p className="muted">Every page of the record, one tap away.</p>
          <ul className="more-grid">{MORE.map((m) => <li key={m.href}><a href={m.href}><b>{m.label}</b><small>{m.note}</small></a></li>)}</ul>
        </div>
      </Sheet>
    </div>
  );
}

type P = { d: TwData; ticks: Record<string, Tick>; open: (s: string) => void; go: (t: Tab) => void; live: boolean };

function R({ r, big = false }: { r: number | null | undefined; big?: boolean }) {
  return <span className={big ? 'r-big' : 'r-chip'} data-tone={toneR(r)}>{fmtR(r)}</span>;
}

/* ─────────────── Today ─────────────── */
function Today(p: P & { nifty: Tick | null }) {
  const { d } = p;
  const lb = useMemo(() => bookLive(d.open, p.ticks), [d.open, p.ticks]);
  const cards = useMemo(() => feed(d, p.ticks), [d, p.ticks]);
  const curve = d.curve.map((x) => x.r);
  const nPct = p.nifty?.prev ? ((p.nifty.px - p.nifty.prev) / p.nifty.prev) * 100 : null;
  return (
    <>
      <section className="hero card" aria-label="The closed book">
        <div className="hero-head"><span>The closed book, net</span><span className="muted">{d.book.closes} closes</span></div>
        <div className="tw-hero-num" data-tone={toneR(d.book.totalR)}>{(d.book.totalR ?? 0) > 0 && <span className="hero-sign">+</span>}<Roll className="hero-num" value={d.book.totalR} dp={2} /><span className="hero-unit">R</span></div>
        <p className="hero-sub">{d.book.winRate != null ? `${Math.round(d.book.winRate)}% of closes made money` : 'No closes yet'}{d.book.expectancy != null ? ` · ${fmtR(d.book.expectancy)} a close on average` : ''}</p>
        <Spark vals={curve} w={640} h={96} toneOf={d.book.totalR} />
        <p className="hero-cap">Running total, in R, close by close{d.book.closes < d.book.needed ? ` · ${d.book.closes} of the ${d.book.needed} a fair test needs` : ''}</p>
        <div className="chips" role="list">
          <span className="chip" role="listitem"><span>Open book</span><b data-tone={toneR(lb.r)}>{fmtR(lb.r)}</b><small>{lb.live ? (p.live ? 'live' : 'last price') : 'at the close'}</small></span>
          <span className="chip" role="listitem"><span>Positions</span><b>{d.book.open}</b>{d.book.awaiting > 0 && <small>{d.book.awaiting} waiting</small>}</span>
          {p.nifty && <span className="chip" role="listitem"><span>Nifty 50</span><Roll value={p.nifty.px} dp={0} /><b data-tone={nPct == null ? 'flat' : nPct >= 0 ? 'up' : 'down'}>{fmt.pct(nPct)}</b></span>}
        </div>
      </section>

      {d.gate && (
        <section className="card gate" data-on={d.gate.on || undefined} aria-labelledby="h-gate">
          <div className="card-head"><h2 id="h-gate">Market gate</h2><span className="gate-state">Gate {d.gate.on ? 'on' : 'off'}</span></div>
          <p>{d.gate.passed} of {d.gate.checks.length} checks passed at the close of {longDate(d.gate.date)}. <span className="muted">The gate is context for the rules, never their switch.</span></p>
          <ul className="gate-checks">{d.gate.checks.map((c) => <li key={c.rule} data-ok={c.ok || undefined}><span aria-hidden="true">{c.ok ? '✓' : '×'}</span>{c.rule}<small>{c.value}</small></li>)}</ul>
        </section>
      )}

      <section className="engines" aria-label="The three rules tonight">
        {d.engines.map((e, i) => (
          <button key={e.id} type="button" className="card engine" onClick={() => p.go('rules')}>
            <span className="engine-code" data-eng={e.id}>{e.id}</span>
            <b className="engine-n"><Roll value={e.queued} dp={0} /></b>
            <span className="engine-name">{e.name}</span>
            <small className="muted">in tonight's queue</small>
          </button>
        ))}
      </section>

      <section aria-labelledby="h-feed" className="feed">
        <div className="sec-head"><h2 id="h-feed">What needs a look</h2><span className="muted">next session {longDate(d.nextDay)}</span></div>
        {!cards.length && <div className="card quiet"><p>A quiet night: nothing closed, nothing new, nothing near a stop.</p></div>}
        {cards.slice(0, 12).map((c) => <FeedCard key={c.key} c={c} open={p.open} />)}
        {cards.length > 12 && <a className="link" href="/overview/">The whole night, {cards.length} items</a>}
      </section>
    </>
  );
}
const KIND_TAG: Record<Card['kind'], string> = { alert: 'Needs a look', due: 'Due next session', closed: 'Closed tonight', taken: 'New in the book' };
function FeedCard({ c, open }: { c: Card; open: (s: string) => void }) {
  return (
    <button type="button" className={`card fc fc-${c.kind}`} onClick={() => open(c.sym)}>
      <span className="fc-tag"><span className="engine-code" data-eng={c.engine}>{c.engine}</span>{KIND_TAG[c.kind]}</span>
      <strong>{c.title}</strong>
      <span className="fc-detail">{c.detail}</span>
    </button>
  );
}

/* ─────────────── Search ─────────────── */
function Finder({ d, onPick }: { d: TwData; onPick: (s: string) => void }) {
  const [t, setT] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const id = requestAnimationFrame(() => input.current?.focus()); return () => cancelAnimationFrame(id); }, []);
  const all = useMemo(() => {
    const m = new Map<string, { sym: string; name: string; note: string }>();
    for (const x of d.open) m.set(x.sym, { sym: x.sym, name: x.name, note: 'In the open book' });
    for (const x of d.closed) if (!m.has(x.sym)) m.set(x.sym, { sym: x.sym, name: '', note: `Closed ${longDate(x.exitDay)} · ${fmtR(x.r)}` });
    return [...m.values()].sort((a, b) => a.sym.localeCompare(b.sym));
  }, [d]);
  const q = t.trim().toUpperCase();
  const res = q ? all.filter((x) => x.sym.includes(q) || x.name.toUpperCase().includes(q)).slice(0, 30) : all.slice(0, 30);
  return (
    <div className="ss">
      <h2 className="ss-name">Search the record</h2>
      <label className="tw-find"><Icon name="search" size={18} /><input ref={input} value={t} onChange={(e) => setT(e.currentTarget.value)} placeholder="Symbol or company" aria-label="Symbol or company" type="search" /></label>
      <ul className="closed">{res.map((x) => <li key={x.sym}><button type="button" onClick={() => onPick(x.sym)}><b>{x.sym}</b><small>{x.name ? `${x.name} · ` : ''}{x.note}</small></button></li>)}</ul>
      {!res.length && <p className="muted">No name in the book or the record matches “{t}”.</p>}
      <p className="muted">Only names the rules have taken are here: the book and every close.</p>
    </div>
  );
}

/* ─────────────── Book ─────────────── */
function PosList(p: P & { compact?: boolean }) {
  if (!p.d.open.length) return <p className="muted">The book is empty tonight.</p>;
  return (
    <ul className="pos">
      {p.d.open.map((x) => <PosRow key={x.id} x={x} {...p} />)}
    </ul>
  );
}
function PosRow({ x, ticks, open, compact }: P & { x: OpenPos; compact?: boolean }) {
  const tk = ticks[x.sym];
  const px = tk?.px ?? x.mark;
  const r = liveR(x, px) ?? x.r;
  const pos = track(x, px);
  const n = near(r, x);
  const hyd = useHydrated();
  return (
    <li>
      <button type="button" onClick={() => open(x.sym)} data-near={n || undefined}>
        <span className="pos-id"><b>{x.sym}</b>{!compact && <small>{x.name}</small>}<span className="engine-code" data-eng={x.engine}>{x.engine}</span></span>
        <span className="pos-px"><Roll value={px} prefix="₹" /><R r={r} /></span>
        {!compact && (
          <span className="pos-bar" aria-hidden="true"><i style={hyd ? { transform: `scaleX(${pos ?? 0})` } : undefined} /></span>
        )}
        {!compact && <small className="pos-left">{x.left != null ? (x.left > 0 ? `${x.left} of ${x.horizon} sessions left` : 'Time stop at the next close') : ''}{x.t1Hit ? ' · first target filled' : ''}</small>}
      </button>
    </li>
  );
}
function Book(p: P) {
  const { d } = p;
  const lb = useMemo(() => bookLive(d.open, p.ticks), [d.open, p.ticks]);
  const nearStop = d.open.filter((x) => near(liveR(x, p.ticks[x.sym]?.px) ?? x.r, x) === 'stop').length;
  return (
    <>
      <section className="card hero" aria-label="The open book">
        <div className="hero-head"><span>Open book, {lb.live ? (p.live ? 'live' : 'at the last price') : 'at the last close'}</span><span className="muted">{d.open.length} positions</span></div>
        <div className="tw-hero-num" data-tone={toneR(lb.r)}>{(lb.r ?? 0) > 0 && <span className="hero-sign">+</span>}<Roll className="hero-num" value={lb.r} dp={2} /><span className="hero-unit">R</span></div>
        <p className="hero-sub">{lb.live ? `${lb.live} of ${lb.of} re-marked on the delayed price, before costs` : 'Marked at the last close'}{d.book.deployedInr != null ? ` · ₹${fmt.px(d.book.deployedInr, 0)} on paper` : ''}{nearStop ? ` · ${nearStop} near ${nearStop === 1 ? 'its stop' : 'their stops'}` : ''}</p>
      </section>
      <section className="card" aria-labelledby="h-pos">
        <div className="card-head"><h2 id="h-pos">Positions</h2><span className="muted">soonest time stop first</span></div>
        <p className="muted pos-key">Each bar runs from the stop (left) to the second target (right).</p>
        <PosList {...p} />
      </section>
    </>
  );
}

function PosSheet({ sym, d, ticks }: P & { sym: string }) {
  const x = d.open.find((o) => o.sym === sym);
  const closed = d.closed.filter((c) => c.sym === sym);
  const [series, setSeries] = useState<{ t: number[]; c: number[] } | null | 'loading'>('loading');
  useEffect(() => {
    let stop = false;
    fetch(`/api/chart?s=${encodeURIComponent(sym)}`).then((r) => r.json()).then((j) => {
      if (stop) return;
      if (j?.ok && Array.isArray(j.t) && Array.isArray(j.c)) { const k = Math.max(0, j.t.length - 130); setSeries({ t: j.t.slice(k), c: j.c.slice(k) }); } else setSeries(null);
    }).catch(() => { if (!stop) setSeries(null); });
    return () => { stop = true; };
  }, [sym]);
  const px = ticks[sym]?.px ?? x?.mark ?? null;
  const r = x ? liveR(x, px) ?? x.r : null;
  const t1 = x && x.t1R != null ? x.entry + x.t1R * (x.entry - x.stop) : null;
  const t2 = x && x.t2R != null ? x.entry + x.t2R * (x.entry - x.stop) : null;
  return (
    <div className="ss">
      <p className="ss-kicker">{x ? <><span className="engine-code" data-eng={x.engine}>{x.engine}</span>{ENG_NAME[x.engine] ?? x.engine} · taken on the close of {longDate(x.asOf)}</> : 'Not in the open book'}</p>
      <h2 className="ss-name">{x?.name ?? sym}</h2>
      {x && <div className="ss-price"><Roll value={px} prefix="₹" className="ss-px" /><R r={r} big /></div>}
      <div className="ss-chart">
        {series === 'loading' ? <div className="skel" style={{ height: 220 }} /> : series ? <Chart t={series.t} c={series.c} base={x?.entry ?? null} label="Daily closes, about six months" /> : <p className="muted chart-empty">No chart for this name just now.</p>}
      </div>
      {x && (
        <div className="ss-grid">
          <Fact k="Entry" v={`₹${fmt.px(x.entry)}`} /><Fact k="Stop" v={`₹${fmt.px(x.stop)}`} /><Fact k={x.t1R != null ? `First target (+${x.t1R}R)` : 'First target'} v={t1 != null ? `₹${fmt.px(t1)}` : 'None'} />
          <Fact k="Risk a share" v={`₹${fmt.px(x.entry - x.stop)}`} /><Fact k="Sessions left" v={x.left != null ? `${Math.max(0, x.left)} of ${x.horizon}` : '—'} /><Fact k={x.t2R != null ? `Second target (+${x.t2R}R)` : 'Second target'} v={t2 != null ? `₹${fmt.px(t2)}` : 'None'} />
        </div>
      )}
      {closed.length > 0 && (
        <section className="ss-sec"><h3>Earlier closes of {sym}</h3><ul className="closed">{closed.map((c, i) => <li key={i}><span>{longDate(c.exitDay)} · {c.engine}</span><R r={c.r} /></li>)}</ul></section>
      )}
      <section className="ss-sec"><h3>The full story</h3><ul className="ss-links"><li><a href={`/book/${encodeURIComponent(sym)}/`}>Levels, ladder and every event<Icon name="out" size={14} /></a></li></ul></section>
    </div>
  );
}
function Fact({ k, v }: { k: string; v: string }) { return <div className="fact"><span>{k}</span><b>{v}</b></div>; }

/* ─────────────── Record ─────────────── */
function Record(p: P) {
  const { d } = p;
  const [n, setN] = useState(20);
  const t = d.curve.map((x) => Date.parse(x.d + 'T10:00:00Z') / 1000), c = d.curve.map((x) => x.r);
  const wins = d.closed.filter((x) => x.r > 0).length;
  return (
    <>
      <section className="card hero" aria-label="The record">
        <div className="hero-head"><span>Every close, net</span><R r={d.book.totalR} /></div>
        <div className="ss-chart">{t.length > 1 ? <Chart t={t} c={c} base={0} label="Running total in R, by exit day" value={(v) => fmtR(v)} /> : <p className="muted chart-empty">The curve starts with the second close.</p>}</div>
        <div className="ss-grid">
          <Fact k="Closes" v={String(d.book.closes)} /><Fact k="Made money" v={d.closed.length ? `${wins} of ${d.closed.length}` : '—'} /><Fact k="Average close" v={fmtR(d.book.expectancy)} />
        </div>
        <p className="muted">{d.book.closes < d.book.needed ? `${d.book.closes} of the ${d.book.needed} closes a fair test needs. A short record says little; it is kept in the open so it can be judged later.` : `Past the ${d.book.needed} closes a fair test needs. Still paper, still not proof.`}</p>
      </section>
      <section className="card" aria-labelledby="h-eng">
        <div className="card-head"><h2 id="h-eng">By rule</h2></div>
        <ul className="eng-rows">{d.engines.map((e) => <li key={e.id}><span><span className="engine-code" data-eng={e.id}>{e.id}</span>{e.name}</span><small className="muted">{e.n} closes{e.winRate != null ? ` · ${Math.round(e.winRate)}% won` : ''}</small><R r={e.totalR} /></li>)}</ul>
      </section>
      <section className="card" aria-labelledby="h-closes">
        <div className="card-head"><h2 id="h-closes">Latest closes</h2><a className="link" href="/record/">Full record</a></div>
        <ul className="closed">{d.closed.slice(0, n).map((x, i) => <li key={i}><button type="button" onClick={() => p.open(x.sym)}><b>{x.sym}</b><small>{longDate(x.exitDay)} · {x.engine}</small></button><R r={x.r} /></li>)}</ul>
        {d.closed.length > n && <button type="button" className="btn btn-ghost" onClick={() => setN((v) => v + 40)}>Show more</button>}
      </section>
    </>
  );
}

/* ─────────────── Rules ─────────────── */
function Rules(p: P) {
  const reduce = useMedia('(prefers-reduced-motion: reduce)');
  return (
    <>
      <p className="lede">Three written rules run on every close. Each names its stocks, its stop and its time limit before the next open, and the record keeps every result, good or bad.</p>
      {p.d.engines.map((e, i) => (
        <section key={e.id} className="card rule" aria-labelledby={`h-${e.id}`}>
          <div className="card-head"><h2 id={`h-${e.id}`}><span className="engine-code" data-eng={e.id}>{e.id}</span>{e.name}</h2><R r={e.totalR} /></div>
          <p>{e.line}.</p>
          <div className="ss-grid">
            <Fact k="Time limit" v={`${e.horizon} sessions`} /><Fact k="Closes" v={String(e.n)} /><Fact k="Average" v={fmtR(e.avgR)} />
          </div>
          <a className="link" href={`/engines/#x-${e.id}`}>Its tests, funnel and scorecard{reduce ? '' : ' →'}</a>
        </section>
      ))}
      <section className="card"><div className="card-head"><h2>How a trade works</h2></div>
        <ol className="steps"><li>After the close, each rule screens the market and names its picks with a stop.</li><li>The book takes a pick at the next open.</li><li>At the first target half the shares are sold and the stop on the rest moves up to the entry; the second target, the stop or the time limit ends the rest.</li><li>Every exit lands in the record, in R: the result divided by the risk taken.</li></ol>
        <a className="link" href="/method/">The full method</a>
      </section>
    </>
  );
}

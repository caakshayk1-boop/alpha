/* Rulebook, the app (Dec 2026): the same shape as the new Alpha — four tabs, a feed of what needs attention,
   rolling figures, a sheet for each entry — over the Rulebook's paper ledger, baked in at build (data.ts). The only
   live part is the delayed price from this site's /api/quotes, which re-marks each open entry's price move between
   closes, before charges, and says so. Paper only: nothing here is an order or advice. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Roll, Chart, Icon, Sheet, Spark, fmt, useHydrated } from '@askakshay/ui/app-kit/ui';
import { liveMove, track, flag, feed, rs, tone, daysTo, marketOpen, dmy, type RbData, type Entry, type Quote, type Card } from './logic.ts';

type Tab = 'today' | 'book' | 'screens' | 'record';
const TABS: { id: Tab; label: string; title: string; icon: string }[] = [
  { id: 'today', label: 'Ledger', title: 'The ledger', icon: 'today' },
  { id: 'book', label: 'Entries', title: 'Open entries', icon: 'book' },
  { id: 'screens', label: 'Screens', title: 'The screens', icon: 'screens' },
  { id: 'record', label: 'Record', title: 'The record', icon: 'record' },
];
const MORE = [
  { href: '/overview/', label: 'Ledger console', note: 'The full account, reconciled' },
  { href: '/calls/', label: 'All entries', note: 'Every entry, open and closed' },
  { href: '/screens/', label: 'Screens in full', note: 'Every test and every run' },
  { href: '/record/', label: 'Full record', note: 'Every result, kept' },
  { href: '/models/', label: 'Models', note: 'How each screen thinks' },
  { href: '/editions/', label: 'Editions', note: 'Week by week' },
  { href: '/practice/', label: 'Practice', note: 'The Gate and the Plan' },
  { href: '/gate/', label: 'The Gate', note: 'Check one paper entry' },
  { href: '/plan/', label: 'The Plan', note: 'Write a monthly plan' },
  { href: '/method/', label: 'Method', note: 'How the book works' },
  { href: '/status/', label: 'Status', note: 'What is fresh, what is not' },
  { href: '/about/', label: 'About', note: 'Who keeps this record' },
  { href: '/privacy/', label: 'Privacy', note: 'What stays on this device' },
  { href: '/terms/', label: 'Terms', note: 'Paper only, not advice' },
];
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

/** Delayed prices for the open book, in batches of 40 (the route's limit), every 30 s while the market is open and the page in view. */
function useQuotes(syms: string[]) {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [at, setAt] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const key = syms.join(',');
  useEffect(() => {
    if (!key) return;
    let stop = false, timer = 0;
    const list = key.split(','); const batches: string[][] = [];
    for (let i = 0; i < list.length; i += 40) batches.push(list.slice(i, i + 40));
    const run = async () => {
      const out: Record<string, Quote> = {}; let latest = 0, any = false;
      await Promise.all(batches.map(async (b) => {
        try {
          const r = await fetch(`/api/quotes?s=${encodeURIComponent(b.join(','))}`, { headers: { accept: 'application/json' } });
          const j = await r.json();
          if (j?.ok) { any = true; for (const [s, q] of Object.entries<any>(j.quotes ?? {})) if (typeof q?.px === 'number') { out[s] = { px: q.px, prev: typeof q.prev === 'number' ? q.prev : null, t: typeof q.t === 'number' ? q.t : null }; if (typeof q.t === 'number') latest = Math.max(latest, q.t); } }
        } catch { /* a batch that fails leaves its names on the close */ }
      }));
      if (stop) return;
      setQuotes(out); setFailed(!any); setAt(latest || null);
      if (marketOpen(Date.now()) && document.visibilityState === 'visible') timer = window.setTimeout(run, 30_000);
    };
    run();
    const vis = () => { if (document.visibilityState === 'visible') { window.clearTimeout(timer); run(); } };
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; window.clearTimeout(timer); document.removeEventListener('visibilitychange', vis); };
  }, [key]);
  return { quotes, at, failed };
}

export default function RbApp({ d }: { d: RbData }) {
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

  const syms = useMemo(() => [...new Set(d.open.map((e) => e.sym))].sort(), [d.open]);
  const { quotes, at, failed } = useQuotes(syms);
  const live = at != null && marketOpen(Date.now()) && Date.now() / 1000 - at < 20 * 60;
  const active = TABS.find((t) => t.id === tab)!;
  const p: P = { d, quotes, open, go, live };

  return (
    <div className="hub rb" data-tab={tab}>
      <nav className="hub-rail" aria-label="Rulebook app">
        <a className="hub-mark" href="/"><span aria-hidden="true">R</span>Rulebook</a>
        {TABS.map((t) => (
          <button key={t.id} type="button" className="hub-tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </button>
        ))}
        <p className="hub-rail-label">More of the Rulebook</p>
        <ul className="hub-more-rail">{MORE.slice(0, 8).map((m) => <li key={m.href}><a href={m.href}>{m.label}</a></li>)}<li><button type="button" onClick={() => setMore(true)}>Everything…</button></li></ul>
        <button type="button" className="hub-find-rail" onClick={() => setFinding(true)}><Icon name="search" size={18} /><span>Search names in the book</span></button>
      </nav>

      <main className="hub-main" id="main">
        <header className="hub-top">
          <div>
            <p className="hub-kicker"><span className="hub-live" data-on={live || undefined} />{live ? 'Live' : 'Market closed'} · ledger at the {dayMonth(d.asOf)} close{at ? <span className="hub-kicker-more"> · entries marked {markStamp(at, live)}</span> : null}</p>
            <h1 className="hub-title">{active.title}</h1>
          </div>
          <div className="hub-actions">
            <button type="button" className="hub-find" onClick={() => setFinding(true)} aria-label="Search names in the book"><Icon name="search" /></button>
            <button type="button" className="hub-find hub-more-btn" onClick={() => setMore(true)} aria-label="More of the Rulebook"><Icon name="grid" /></button>
          </div>
        </header>

        <div className="hub-view" key={tab}>
          {tab === 'today' && <Today {...p} />}
          {tab === 'book' && <Book {...p} />}
          {tab === 'screens' && <Screens {...p} />}
          {tab === 'record' && <Record {...p} />}
        </div>
        {failed && d.open.length > 0 && <p className="hub-note">Live prices could not be read just now; entries show the last close. It will try again on its own.</p>}
        <p className="hub-foot">A public paper record of four written screens: no orders, no money, not advice. Prices are delayed and unofficial. <a href="/method/">How the book works</a> · <a href="/privacy/">Privacy</a></p>
      </main>

      <aside className="hub-aside" aria-label="Open entries, live">
        <section className="card"><div className="card-head"><h2>Open entries</h2><span className="muted">{d.open.length}</span></div>
          <EntryList {...p} compact /></section>
      </aside>

      <nav className="tabbar-m" aria-label="Rulebook app tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </button>
        ))}
      </nav>

      <Sheet open={!!sym} onClose={close} label={sym ?? 'Entry'}>
        {sym && <EntrySheet key={sym} sym={sym} {...p} />}
      </Sheet>
      <Sheet open={finding} onClose={() => setFinding(false)} label="Search names in the book">
        {finding && <Finder d={d} onPick={(s) => { setFinding(false); open(s); }} />}
      </Sheet>
      <Sheet open={more} onClose={() => setMore(false)} label="More of the Rulebook">
        <div className="ss"><h2 className="ss-name">More of the Rulebook</h2><p className="muted">Every page of the record, one tap away.</p>
          <ul className="more-grid">{MORE.map((m) => <li key={m.href}><a href={m.href}><b>{m.label}</b><small>{m.note}</small></a></li>)}</ul>
        </div>
      </Sheet>
    </div>
  );
}

type P = { d: RbData; quotes: Record<string, Quote>; open: (s: string) => void; go: (t: Tab) => void; live: boolean };
const screenName = (d: RbData, id: string) => d.screens.find((s) => s.id === id)?.name ?? id;
function Tag({ d, id }: { d: RbData; id: string }) { return <span className="scr-tag" data-scr={id}>{screenName(d, id)}</span>; }
function Money({ v, signed = true }: { v: number | null | undefined; signed?: boolean }) { return <b className="money" data-tone={tone(v)}>{rs(v, signed)}</b>; }

/* ─────────────── Ledger (today) ─────────────── */
function Today(p: P) {
  const { d } = p;
  const cards = useMemo(() => feed(d, p.quotes, p.live), [d, p.quotes, p.live]);
  const liveNet = useMemo(() => { let s = 0, n = 0; for (const e of d.open) { const m = liveMove(e, p.quotes[e.sym]?.px); if (m) { s += m.rs; n++; } } return n ? { rs: Math.round(s), n } : null; }, [d.open, p.quotes]);
  const curve = d.curve.map((x) => x.ret ?? 0);
  return (
    <>
      <section className="hero card" aria-label="The paper account">
        <div className="hero-head"><span>Paper equity, the book value</span><span className="muted">{d.account.exact ? 'reconciled' : 'as filed'}</span></div>
        <Roll className="hero-num rb-num" value={d.account.equity} dp={0} prefix="₹" />
        <p className="hero-sub">{d.account.sinceStart != null ? <><b data-tone={tone(d.account.sinceStart)}>{fmt.pct(d.account.sinceStart)}</b> since the record began</> : 'The record has just begun'}{d.account.bench != null ? <> · Nifty 500 <b data-tone={tone(d.account.bench)}>{fmt.pct(d.account.bench)}</b></> : ''}</p>
        <Spark vals={curve} w={640} h={96} toneOf={d.account.sinceStart} />
        <p className="hero-cap">Return on the starting capital{d.capital ? ` of ${rs(d.capital)}` : ''}, close by close, after charges</p>
        <div className="chips" role="list">
          <span className="chip" role="listitem"><span>Open entries</span><b>{d.open.length}</b>{d.waiting.length > 0 && <small>{d.waiting.length} waiting</small>}</span>
          <span className="chip" role="listitem"><span>In shares</span><b>{rs(d.account.shares)}</b></span>
          <span className="chip" role="listitem"><span>Cash</span><b>{rs(d.account.cash)}</b></span>
          {liveNet && <span className="chip" role="listitem"><span>Move since entry</span><Money v={liveNet.rs} /><small>{p.live ? 'live' : 'last price'}, before charges</small></span>}
        </div>
      </section>

      <section aria-labelledby="h-feed" className="feed">
        <div className="sec-head"><h2 id="h-feed">Needs attention</h2><span className="muted">{cards.filter((c) => c.kind === 'alert' || c.kind === 'due').length || 'nothing'} flagged</span></div>
        {!cards.length && <div className="card quiet"><p>Nothing needs attention: no entry near its stop, none near its one-month limit.</p></div>}
        {cards.slice(0, 12).map((c) => <FeedCard key={c.key} c={c} d={d} open={p.open} />)}
      </section>

      <section aria-labelledby="h-scr">
        <div className="sec-head"><h2 id="h-scr">The four screens</h2><button type="button" className="link" onClick={() => p.go('screens')}>All</button></div>
        <div className="scr-grid">
          {d.screens.map((s) => (
            <button key={s.id} type="button" className="card scr" data-scr={s.id} onClick={() => p.go('screens')}>
              <span className="scr-name">{s.name}</span>
              <b className="scr-n"><Roll value={s.open} dp={0} /></b>
              <small className="muted">open · net <Money v={s.net} /></small>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
const KIND_TAG: Record<Card['kind'], string> = { alert: 'Near the stop', due: 'One-month limit', new: 'New entry', closed: 'Closed at this close', waiting: 'Next session' };
function FeedCard({ c, d, open }: { c: Card; d: RbData; open: (s: string) => void }) {
  return (
    <button type="button" className={`card fc fc-${c.kind}`} onClick={() => open(c.sym)}>
      <span className="fc-tag"><Tag d={d} id={c.screen} />{KIND_TAG[c.kind]}</span>
      <strong>{c.title}</strong>
      <span className="fc-detail">{c.detail}</span>
    </button>
  );
}

/* ─────────────── Entries ─────────────── */
function EntryList(p: P & { compact?: boolean }) {
  if (!p.d.open.length) return <p className="muted">No open entries at this close.</p>;
  return <ul className="pos">{p.d.open.map((e) => <EntryRow key={e.id} e={e} {...p} />)}</ul>;
}
function EntryRow({ e, d, quotes, open, compact }: P & { e: Entry; compact?: boolean }) {
  const px = quotes[e.sym]?.px ?? e.last;
  const m = liveMove(e, px);
  const pos = track(e, px);
  const f = flag(e, px, d.asOf);
  const left = daysTo(d.asOf, e.exitBy);
  const hyd = useHydrated();
  return (
    <li>
      <button type="button" onClick={() => open(e.sym)} data-flag={f || undefined}>
        <span className="pos-id"><b>{e.sym}</b>{!compact && <Tag d={d} id={e.screen} />}</span>
        <span className="pos-px"><Roll value={px} prefix="₹" /><span className="r-chip" data-tone={tone(m?.pct)}>{fmt.pct(m?.pct)}</span></span>
        {!compact && <span className="pos-bar" aria-hidden="true"><i style={hyd ? { transform: `scaleX(${pos ?? 0})` } : undefined} /></span>}
        {!compact && <small className="pos-left">{left != null ? (left > 0 ? `Out by ${dmy(e.exitBy)} · ${left} ${left === 1 ? 'day' : 'days'} left` : 'The one-month limit ends at this close') : ''}</small>}
      </button>
    </li>
  );
}
function Book(p: P) {
  const { d } = p;
  const flagged = d.open.filter((e) => flag(e, p.quotes[e.sym]?.px, d.asOf) != null).length;
  return (
    <>
      <section className="card hero" aria-label="Open entries">
        <div className="hero-head"><span>Open entries, after charges</span><span className="muted">{d.open.length}</span></div>
        <Roll className="hero-num rb-num" value={d.account.openNet == null ? null : Math.abs(d.account.openNet)} dp={0} prefix={(d.account.openNet ?? 0) > 0 ? '+₹' : (d.account.openNet ?? 0) < 0 ? '−₹' : '₹'} />
        <p className="hero-sub">The ledger's unbooked result at the close of {dmy(d.asOf)}{flagged ? ` · ${flagged} need${flagged === 1 ? 's' : ''} attention` : ''}</p>
      </section>
      <section className="card" aria-labelledby="h-ent">
        <div className="card-head"><h2 id="h-ent">Entries</h2><span className="muted">soonest limit first</span></div>
        <p className="muted pos-key">Each bar runs from the stop (left) to the profit target (right). The % is the price move since entry{p.live ? ', live' : ''}, before charges.</p>
        <EntryList {...p} />
      </section>
      {d.waiting.length > 0 && (
        <section className="card" aria-labelledby="h-wait">
          <div className="card-head"><h2 id="h-wait">Waiting for the next open</h2><span className="muted">{d.waiting.length}</span></div>
          <ul className="closed">{d.waiting.map((w) => <li key={w.sym + w.screen}><span><b>{w.sym}</b></span><Tag d={d} id={w.screen} /></li>)}</ul>
        </section>
      )}
    </>
  );
}

function EntrySheet({ sym, d, quotes }: P & { sym: string }) {
  const e = d.open.find((o) => o.sym === sym);
  const past = d.closed.filter((c) => c.sym === sym);
  const [series, setSeries] = useState<{ t: number[]; c: number[] } | null | 'loading'>('loading');
  useEffect(() => {
    let stop = false;
    fetch(`/api/chart?s=${encodeURIComponent(sym)}`).then((r) => r.json()).then((j) => {
      if (stop) return;
      const pts = Array.isArray(j?.points) ? j.points.slice(-130) : [];
      setSeries(pts.length > 1 ? { t: pts.map((x: { t: string }) => Date.parse(x.t + 'T10:00:00Z') / 1000), c: pts.map((x: { c: number }) => x.c) } : null);
    }).catch(() => { if (!stop) setSeries(null); });
    return () => { stop = true; };
  }, [sym]);
  const px = quotes[sym]?.px ?? e?.last ?? null;
  const m = e ? liveMove(e, px) : null;
  const href = e?.href ?? past[0]?.href ?? null;
  return (
    <div className="ss">
      <p className="ss-kicker">{e ? <><Tag d={d} id={e.screen} /> entered {dmy(e.entry)}</> : 'Not in the open book'}</p>
      <h2 className="ss-name">{sym}</h2>
      {e && <div className="ss-price"><Roll value={px} prefix="₹" /><span className="r-big" data-tone={tone(m?.pct)}>{fmt.pct(m?.pct)}</span></div>}
      <div className="ss-chart">
        {series === 'loading' ? <div className="skel" style={{ height: 220 }} /> : series ? <Chart t={series.t} c={series.c} base={e?.entryPx ?? null} label="Daily closes, about six months" /> : <p className="muted chart-empty">No chart for this name just now.</p>}
      </div>
      {e && (
        <div className="ss-grid">
          <Fact k="Entry" v={rs(e.entryPx, false, 2)} /><Fact k="Stop" v={rs(e.stop, false, 2)} /><Fact k="Target" v={rs(e.target, false, 2)} />
          <Fact k="Shares" v={e.qty != null ? e.qty.toLocaleString('en-IN') : '—'} /><Fact k="Put in" v={rs(e.invested)} /><Fact k="Out by" v={dmy(e.exitBy)} />
          <Fact k={`At the close, after charges${e.pct != null ? ` · ${fmt.pct(e.pct)}` : ''}`} v={rs(e.pnl, true)} tone={tone(e.pnl)} /><Fact k="Price move since entry, before charges" v={m ? rs(m.rs, true) : '—'} tone={tone(m?.rs)} />
        </div>
      )}
      {past.length > 0 && <section className="ss-sec"><h3>Earlier results for {sym}</h3><ul className="closed">{past.map((c, i) => <li key={i}><span>{dmy(c.exit)} · {c.reason}</span><Money v={c.pnl} /></li>)}</ul></section>}
      {href && <section className="ss-sec"><h3>The full story</h3><ul className="ss-links"><li><a href={href}>The entry's page: rule, fills and charges<Icon name="out" size={14} /></a></li></ul></section>}
    </div>
  );
}
function Fact({ k, v, tone: t }: { k: string; v: string; tone?: string }) { return <div className="fact"><span>{k}</span><b data-tone={t}>{v}</b></div>; }

/* ─────────────── Screens ─────────────── */
function Screens(p: P) {
  return (
    <>
      <p className="lede">Four written screens run every week. Each one names its stocks, the book enters them at the next session, and a fixed exit rule ends every entry at the first of its stop, its target, the screen dropping it where the rule says so, or one month.</p>
      {p.d.screens.map((s) => (
        <section key={s.id} className="card rule" aria-labelledby={`h-${s.id}`}>
          <div className="card-head"><h2 id={`h-${s.id}`}><span className="scr-dot" data-scr={s.id} aria-hidden="true" />{s.name}</h2><Money v={s.net} /></div>
          <p>{s.short}</p>
          <p className="muted">{s.rule}</p>
          <div className="ss-grid">
            <div className="fact"><span>Open now</span><b>{s.open}</b></div><div className="fact"><span>Listed last run</span><b>{s.listed ?? '—'}</b></div><div className="fact"><span>Last run</span><b>{s.runDate ? dmy(s.runDate) : '—'}</b></div>
          </div>
          <a className="link" href={`/screens/#${s.id}`}>Its tests and every run</a>
        </section>
      ))}
    </>
  );
}

/* ─────────────── Record ─────────────── */
function Record(p: P) {
  const { d } = p;
  const [n, setN] = useState(20);
  const pts = d.curve.filter((x) => x.ret != null);
  const t = pts.map((x) => Date.parse(x.d + 'T10:00:00Z') / 1000), c = pts.map((x) => x.ret as number);
  return (
    <>
      <section className="card hero" aria-label="The record">
        <div className="hero-head"><span>Return since the start, after charges</span><b data-tone={tone(d.account.sinceStart)}>{fmt.pct(d.account.sinceStart)}</b></div>
        <div className="ss-chart">{t.length > 1 ? <Chart t={t} c={c} base={0} label="Return on starting capital, by close" value={(v) => fmt.pct(v)} /> : <p className="muted chart-empty">The curve starts with the second close.</p>}</div>
        <div className="ss-grid">
          <Fact k="Closed entries" v={String(d.stats.n)} /><Fact k="Made money" v={d.stats.n ? `${d.stats.wins} of ${d.stats.n}` : '—'} /><Fact k="Booked, after charges" v={rs(d.account.bookedNet, true)} tone={tone(d.account.bookedNet)} />
        </div>
        <p className="muted">{d.stats.n < 30 ? `${d.stats.n} closed entries. A short record says little; it is kept in the open so it can be judged later.` : 'Still a paper record, not proof of an edge.'}</p>
      </section>
      <section className="card" aria-labelledby="h-closes">
        <div className="card-head"><h2 id="h-closes">Latest results</h2><a className="link" href="/record/">Full record</a></div>
        {!d.closed.length && <p className="muted">No entry has closed yet.</p>}
        <ul className="closed">{d.closed.slice(0, n).map((x, i) => <li key={i}><button type="button" onClick={() => p.open(x.sym)}><b>{x.sym}</b><small>{dmy(x.exit)} · {x.reason}</small></button><Money v={x.pnl} /></li>)}</ul>
        {d.closed.length > n && <button type="button" className="btn btn-ghost" onClick={() => setN((v) => v + 40)}>Show more</button>}
      </section>
    </>
  );
}

/* ─────────────── Search ─────────────── */
function Finder({ d, onPick }: { d: RbData; onPick: (s: string) => void }) {
  const [t, setT] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const id = requestAnimationFrame(() => input.current?.focus()); return () => cancelAnimationFrame(id); }, []);
  const all = useMemo(() => {
    const m = new Map<string, { sym: string; note: string }>();
    for (const x of d.open) m.set(x.sym, { sym: x.sym, note: `Open · ${screenName(d, x.screen)}` });
    for (const x of d.closed) if (!m.has(x.sym)) m.set(x.sym, { sym: x.sym, note: `Closed ${dmy(x.exit)} · ${rs(x.pnl, true)}` });
    return [...m.values()].sort((a, b) => a.sym.localeCompare(b.sym));
  }, [d]);
  const q = t.trim().toUpperCase();
  const res = (q ? all.filter((x) => x.sym.includes(q)) : all).slice(0, 30);
  return (
    <div className="ss">
      <h2 className="ss-name">Search the book</h2>
      <label className="tw-find"><Icon name="search" size={18} /><input ref={input} value={t} onChange={(e) => setT(e.currentTarget.value)} placeholder="Symbol" aria-label="Symbol" type="search" /></label>
      <ul className="closed">{res.map((x) => <li key={x.sym}><button type="button" onClick={() => onPick(x.sym)}><b>{x.sym}</b><small>{x.note}</small></button></li>)}</ul>
      {!res.length && <p className="muted">No name in the book or the record matches “{t}”.</p>}
    </div>
  );
}

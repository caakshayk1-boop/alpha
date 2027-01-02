import { ColourKey } from '@askakshay/ui/components/ColourKey.tsx';
import { PriceBasis } from '../islands/PriceBasis.tsx';
import { priceFor } from '../islands/useLiveQuote.ts';
import { PriceMap } from '@askakshay/ui/components/PriceMap.tsx';
import { Desk, Research } from '@askakshay/ui/components/Desk.tsx';
import { type Brief, type LiveBook } from '@askakshay/ui/components/PnlBrief.tsx';
import { ScoreRadar, BooksStrip } from './Lens.tsx';
import { MarketHero } from './Hero.tsx';
/* Alpha app: the research notebook for 1,000 Indian companies. Four tabs (21 Dec 2026): Home (search, the week's study,
   what changed on your names), Companies, Reads and Desk. The market itself (indices, sectors, movers, the brief, news)
   is Radar's job; Alpha links there instead of repeating it. A company opens as a sheet. Every figure is from this
   site's own feeds; nothing is guessed. */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { HOLD_MS, holdOrder, type Held } from '../lib/hold-order.ts';
import { useHub, useLive, useNews, useOffline, useQuotes, useRegime, useIndexYear, useScreen, useTrips, useWatch, loadDay, type Quote, type Regime, type IndexYear, type Series } from './store.ts';
import { plainDay } from '@askakshay/ui/components/price-list';
import { feedCards, fmt, makeMatcher, quoteOf, search, tone, topicOf, todayNews, tripLabel, tripState, type Card, type LiveQ, type News, type Stock, type Trip, type TripKind } from './rules.ts';
import { Chg, Icon, Meter, Roll, Sheet, Spark, Split, useMedia, useNow } from '@askakshay/ui/app-kit/ui';
import { closeBasis, quoteBasis, followIntraday, TRIP_LIMIT } from './trust.ts';
import { TABS, MORE, type Tab } from './nav.ts';
import { moveContext } from '../lib/move-context.ts';
import { proShell } from '@askakshay/ui/pro/shell';
import PositionSummary, { OpenTrades, usePositionLayers, usePositions } from '@askakshay/ui/components/PositionSummary.tsx';
import PowerChart from '@askakshay/ui/components/PowerChartLazy.tsx';
import type { SetId } from '@askakshay/ui/power-chart';

const STARTERS = ['RELIANCE', 'HDFCBANK', 'TCS', 'INFY', 'ICICIBANK', 'BHARTIARTL', 'ITC', 'LT'];
const EMPTY = new Map<string, LiveQ>();
const tabbable = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

type Study = { title: string; name: string; date: string; href: string; kicker?: string; cta?: string };
type EdStudy = { sym: string; name: string; industry: string | null; minutes: number | null; label: string; tiles: { label: string; figure: string }[]; watch: string[]; href: string };
export default function HubApp({ study, studies = [], edition = null }: { study?: Study; studies?: EdStudy[]; edition?: string | null }) {
  const header = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [sym, setSym] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const dismissFinder = useCallback(() => setFinding(false), []);
  const dismissMore = useCallback(() => setMore(false), []);
  const [toast, setToast] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const now = useNow(30_000);

  const screen = useScreen(), news = useNews(), hub = useHub(), quotes = useQuotes(), liveState = useLive(), regime = useRegime(), indexYear = useIndexYear();
  const offline = useOffline();
  const [watch, setWatch, watchReady] = useWatch();
  const [trips, setTrips] = useTrips();

  const stocks = screen.data?.stocks ?? [];
  const bySym = useMemo(() => new Map(stocks.map((s) => [s.sym, s])), [stocks]);
  const live = useMemo(() => {
    if (offline || !liveState?.fresh) return EMPTY;
    const out = new Map<string,LiveQ>();
    for (const s of bySym.values()) {
      const q=priceFor(liveState,s.sym,s.price,s.asOf,s.priceStale);
      if (q) out.set(s.sym,q);
    }
    return out;
  }, [offline, liveState, bySym]);
  const match = useMemo(() => makeMatcher(stocks), [stocks]);
  const q = useMemo(() => new Map((quotes.data ?? []).map((x) => [x.id, x])), [quotes.data]);
  const leadNews = useMemo(() => todayNews(news.data ?? [], match, now ?? undefined), [news.data, match, now]);
  const asOf = screen.data?.asOf ?? null;
  const markSession = liveState?.markSession ?? liveState?.session;
  useEffect(() => {
    const el = header.current; if (!el || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty('--alpha-head-height', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    const observer = new ResizeObserver(measure); observer.observe(el); measure();
    return () => { observer.disconnect(); root.style.removeProperty('--alpha-head-height'); };
  }, []);

  /* the URL keeps the tab (#markets) and the open company (#s=TCS), so Back closes a sheet like an app */
  useEffect(() => {
    const read = () => {
      let h = '';
      try { h = decodeURIComponent(location.hash.slice(1)); } catch { /* a malformed hash opens Today */ }
      const m = h.match(/^s=([A-Z0-9&-]{1,20})$/);
      setSym(m ? m[1] : null);
      if (!m) { const t = TABS.find((x) => x.id === h)?.id; setTab(t ?? 'today'); }
    };
    read(); window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const go = useCallback((t: Tab) => { setTab(t); history.replaceState(null, '', t === 'today' ? location.pathname : '#' + t); document.querySelector('.hub-main')?.scrollTo({ top: 0 }); }, []);
  const pushed = useRef(false);
  const open = useCallback((s: string) => { setFinding(false); if (/^#s=/.test(location.hash)) { history.replaceState(null, '', '#s=' + encodeURIComponent(s)); setSym(s); } else { pushed.current = true; location.hash = 's=' + encodeURIComponent(s); } }, []);
  const close = useCallback(() => { if (pushed.current) { pushed.current = false; history.back(); } else { history.replaceState(null, '', location.pathname); setSym(null); } }, []);

  /* keyboard: / or ⌘K finds a company (no animation: it is used many times a day) */
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (document.documentElement.classList.contains('hub-locked')) return;
      const typing = (e.target as HTMLElement)?.closest?.('input,textarea,[contenteditable]');
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); setFinding(true); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);

  useEffect(() => {
    if (!finding && !more && !sym) return;
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const dialog = [...document.querySelectorAll<HTMLElement>('.finder[role="dialog"],.sheet-wrap[data-open] .sheet[role="dialog"]')].at(-1);
      if (!dialog) return;
      const choices = [...dialog.querySelectorAll<HTMLElement>(tabbable)].filter(el => el.getClientRects().length && el.tabIndex >= 0);
      const first = choices[0], last = choices.at(-1), active = document.activeElement;
      if (!first || !last) { e.preventDefault(); dialog.focus(); }
      else if (e.shiftKey && (active === first || !choices.includes(active as HTMLElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !choices.includes(active as HTMLElement))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', trap);
    return () => document.removeEventListener('keydown', trap);
  }, [finding, more, sym]);

  /* a trip that goes off while you are here says so once */
  const fired = useRef<Map<string, boolean> | null>(null);
  useEffect(() => {
    if (offline || !liveState || !bySym.size) return; // judge only once prices and the company list are in
    const first = fired.current == null;
    const seen = fired.current ?? new Map<string, boolean>();
    for (const t of trips) {
      const s = bySym.get(t.sym); if (!s) continue;
      const qq = quoteOf(s, live.get(t.sym));
      const hit = tripState(t, qq.px, qq.pct).hit;
      const was = seen.get(t.id);
      if (hit && was === false && !first) setToast(`${t.sym} trip met at ₹${fmt.px(qq.px)} · ${qq.live ? 'delayed quote' : 'screen close'}`);
      seen.set(t.id, hit);
    }
    fired.current = seen;
  }, [trips, live, bySym, liveState, offline]);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 5200); return () => window.clearTimeout(id); }, [toast]);

  const toggleWatch = useCallback((s: string) => {
    if (!watch.includes(s) && watch.length >= 100) { setToast('Your list has 100 names. Remove one before following another.'); return; }
    setWatch(w => w.includes(s) ? w.filter(x => x !== s) : [s, ...w]);
  }, [setWatch, watch]);
  const addTrip = (t: Omit<Trip, 'id' | 'made'>) => {
    if (trips.some(x => x.sym === t.sym && x.kind === t.kind && x.level === t.level)) { setToast('This trip is already set for ' + t.sym + '.'); return; }
    if (trips.length >= 50) { setToast('Remove a trip before adding another. You have 50 saved.'); return; }
    const trip: Trip = { ...t, id: `${t.sym}-${Date.now().toString(36)}`, made: Date.now() };
    const s = bySym.get(t.sym), qq = s ? quoteOf(s, live.get(t.sym)) : null;
    const now = qq ? tripState(trip, qq.px, qq.pct).hit : false;
    fired.current?.set(trip.id, now);
    setTrips((all) => all.length >= 50 || all.some(x => x.sym === t.sym && x.kind === t.kind && x.level === t.level) ? all : [trip, ...all]);
    setToast(now ? `Trip set: ${t.sym} ${tripLabel(trip)}. The displayed price of ₹${fmt.px(qq?.px)} already meets it.` : `Trip set: ${t.sym} ${tripLabel(trip)}`);
  };
  const dropTrip = (id: string) => setTrips((all) => all.filter((t) => t.id !== id));

  const nifty = q.get('nifty');
  const status = offline ? 'Offline on this device' : !liveState ? 'Checking market session' : liveState.phase === 'continuous' ? 'NSE session open' : liveState.phase === 'auction' ? 'NSE closing session' : 'NSE session closed';
  const ctx = { liveState, stocks, bySym, live, q, news: news.data ?? [], hub: hub.data, watch, trips, match, now: now ?? 0, open, toggleWatch, dropTrip, go, asOf, markSession, quoteHealth: quotes.health, offline, screenFailed: screen.failed };
  const active = TABS.find((t) => t.id === tab)!;

  // The askakshay Pro shell (19 Dec 2026), as on Tripwire and the Rulebook: sliding tab pill, glass header on scroll, cards
  // rising in on each tab, light and dark by hand. Started after hydration; the home scrolls inside .hub-main.
  useEffect(() => {
    proShell({ tabs: '.tabbar-m', active: ':scope > [aria-current]', main: '.hub-view', cards: '.hub-view > :is(section, .card, div, button)',
      scroller: '.hub-main', theme: true, page: () => document.querySelector('.hub-title')?.textContent });
  }, []);

  return (
    <div className="hub" data-desk="alpha" data-tab={tab}
      /* 1 Jan 2027, design step 6: ambient light from the market's state and the NSE session (see ambient.css). Decoration only. */
      data-ambient={regime.data?.key ?? undefined}
      data-session={offline || !liveState ? 'unknown' : liveState.phase === 'continuous' ? 'open' : liveState.phase === 'auction' ? 'auction' : 'closed'}>
      <nav className="hub-rail" aria-label="Alpha app">
        <a className="hub-mark" href="/"><span aria-hidden="true">α</span>Alpha</a>
        {TABS.map((t) => (
          <button key={t.id} type="button" className="hub-tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.id} /><span>{t.label}</span>
            {t.id === 'watch' && trips.some((x) => { const s = bySym.get(x.sym); const qq = s ? quoteOf(s, live.get(x.sym)) : null; return qq ? tripState(x, qq.px, qq.pct).hit : false; }) && <i className="hub-dot" aria-label="A trip has gone off" />}
          </button>
        ))}
        <p className="hub-rail-label">Research</p>
        <ul className="hub-more-rail"><li><a href="/research/">Explore tools and studies</a></li><li><button type="button" onClick={() => setMore(true)}>All research links</button></li></ul>
        <button type="button" className="hub-find-rail hub-go" onClick={() => setFinding(true)}><Icon name="search" size={18} /><span>Search companies</span><kbd>/</kbd></button>
      </nav>

      <main className="hub-main" id="main" tabIndex={-1}>
        <header className="hub-top" ref={header}>
          <span className="desk-icon" aria-hidden="true">α</span>
          <div>
            <p className="hub-kicker">{stocks.length ? stocks.length.toLocaleString('en-IN') : '1,000'} companies</p>
            <h1 className="hub-title">{tab === 'today' ? greeting(now) : active.title}</h1>
          </div>
          <div className="hub-actions">
            <button type="button" className="hub-find" onClick={() => setFinding(true)} aria-label="Search companies"><Icon name="search" /></button>
            <button type="button" className="hub-find pro-theme" data-pro-theme aria-label="Switch between light and dark"><svg className="ico pro-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg><svg className="ico pro-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg></button>
            <button type="button" className="hub-find hub-more-btn" onClick={() => setMore(true)} aria-label="Explore Alpha"><Icon name="grid" /></button>
          </div>
        </header>
        <div className="pro-statusrow"><a className="pro-status" href="/status/"><i className="pro-dot hub-live" data-on={liveState?.phase === 'continuous' || undefined} aria-hidden="true" /><b>{status}</b></a>{/* 31 Dec 2026 (lighter home): the Radar card on Today became this one link. */}<a className="pro-status hub-radar" href={RADAR}>Live market in Radar</a></div>
        <ColourKey />

        {offline && <p className="alpha-data-notice" role="status">Quotes cannot update while offline. Any saved figures keep their original dates.</p>}
        <div className="hub-view" key={tab}>
          {tab === 'today' && <Today {...ctx} study={study} watchReady={watchReady} find={() => setFinding(true)} regime={regime.data} regimeFailed={regime.failed} indexYear={indexYear.data} />}
          {tab === 'companies' && <Companies {...ctx} find={() => setFinding(true)} />}
          {tab === 'reads' && <Reads {...ctx} leadNews={leadNews} newsFailed={news.failed} study={study} studies={studies} edition={edition} />}
          {tab === 'watch' && <Watch {...ctx} find={() => setFinding(true)} />}
        </div>
        {screen.failed && !stocks.length && <p className="hub-note">The company list could not be read just now. It will try again on its own.</p>}
        <p className="hub-foot">Delayed, unofficial prices from this site's own feeds; scores and lists are rules-based research, not advice. <a href="/about/">How Alpha works</a> · <a href="/privacy/">Privacy</a></p>
      </main>

      <aside className="hub-aside" aria-label="My Names">
        <WatchList {...ctx} compact find={() => setFinding(true)} />
        <ResultsAhead {...ctx} />
      </aside>

      <nav className="tabbar-m" data-dock="" aria-label="Alpha app tabs">
                {TABS.map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.id} /><span>{t.label}</span>
          </button>
        ))}
      </nav>

      <Sheet open={!!sym} onClose={close} label={sym ? `${bySym.get(sym)?.name ?? sym}` : 'Company'}>
        {sym && <StockSheet key={sym} sym={sym} {...ctx} addTrip={addTrip} />}
      </Sheet>
      <Sheet open={more} onClose={dismissMore} label="Explore Alpha">
        <div className="ss"><h2 className="ss-name">Explore Alpha</h2><p className="muted">Every research page of Alpha, one tap away.</p>
          <ul className="more-grid">{MORE.map((m) => <li key={m.href}><a href={m.href}><b>{m.label}</b><small>{m.note}</small></a></li>)}</ul>
        </div>
      </Sheet>
      {finding && <Finder stocks={stocks} watch={watch} onPick={open} onClose={dismissFinder} />}
      <div className="hub-toast" role="status" aria-live="polite" data-on={toast ? '' : undefined}>{toast}</div>
    </div>
  );
}

type Ctx = { liveState: ReturnType<typeof useLive>; stocks: Stock[]; bySym: Map<string, Stock>; live: Map<string, LiveQ>; q: Map<string, Quote>; news: News[]; hub: ReturnType<typeof useHub>['data']; watch: string[]; trips: Trip[]; match: (n: News) => string[]; now: number; asOf: string | null; markSession?: string; quoteHealth: ReturnType<typeof useQuotes>['health']; offline: boolean; screenFailed: boolean; open: (s: string) => void; toggleWatch: (s: string) => void; dropTrip: (id: string) => void; go: (t: Tab) => void };

/* ─────────────── Today ─────────────── */
/* Good morning, afternoon or evening by the clock in India (IST). */
/** The newest delayed quote's time in India, for the score map's basis line. */
function liveStamp(live: Map<string, LiveQ>): string | null {
  let t = 0; for (const q of live.values()) if (q.t > t) t = q.t;
  return t ? new Date(t * 1000).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) + ' IST' : null;
}
function greeting(now: number | null): string {
  if (!now) return 'Research';
  const h = new Date(now + 330 * 60_000).getUTCHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
const QUICK: [string, string][] = [['/screen/', 'All companies'], ['/calendar/', 'Results ahead'], ['/compare/', 'Compare']];
function StudyCard({ study }: { study?: Study }) {
  if (!study) return null;
  return (
    <a className="card nb-study" href={study.href}>
      <span className="nb-study-k">{study.kicker ?? "This week's study"} · {dateShort(study.date)}</span>
      <b className="nb-study-t">{study.title}</b>
      <span className="nb-study-n">{study.name} · {study.cta ?? 'read the study'}</span>
    </a>
  );
}

function Today(p: Ctx & { study?: Study; watchReady: boolean; find: () => void; regime: Regime | null; regimeFailed: boolean; indexYear: IndexYear | null }) {
  const largest = useMemo(() => p.stocks.filter(s => s.mcap != null && s.mcap > 0).sort((a,b) => b.mcap! - a.mcap!), [p.stocks]);
  const tiles = useMemo(() => largest.map(s => ({sym:s.sym, sector:s.sector, day:s.asOf, ...quoteOf(s, p.live.get(s.sym))})), [largest,p.live]);
  const cards = useMemo(() => (p.now ? feedCards({ watch: p.watch, trips: p.trips, stocks: p.bySym, live: p.live, news: p.news, match: p.match, now: p.now }) : []), [p.watch, p.trips, p.bySym, p.live, p.news, p.match, p.now]);
  return (
    <>
      {/* 1 Jan 2027, design step 1 (visual hierarchy): the market's state first, then search, then your names; maps and lists after. */}
      <MarketHero regime={p.regime} failed={p.regimeFailed} year={p.indexYear} nifty={p.q.get('nifty')} open={!p.offline && (p.liveState?.phase === 'continuous' || p.liveState?.phase === 'auction')} />
      <button type="button" className="nb-search" onClick={p.find}><Icon name="search" size={20} /><span>Search a company, ticker or sector</span><kbd>/</kbd></button>
      <nav className="nb-quick" aria-label="Quick research">{QUICK.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>

      <StudyCard study={p.study} />

      <section aria-labelledby="h-you" className="feed">
        <div className="sec-head"><h2 id="h-you">Your names</h2>{p.watch.length > 0 && <button type="button" className="link" onClick={() => p.go('watch')}>{p.watch.length} {p.watch.length === 1 ? 'name' : 'names'}</button>}</div>
        {p.watchReady && !p.watch.length && (
          <div className="card onboard">
            <h3>Start your notebook</h3>
            <p>Follow a few companies. Their big moves, results dates, news and your trips show up here first.</p>
            <div className="pick">{STARTERS.filter((s) => p.bySym.has(s)).map((s) => <button type="button" key={s} onClick={() => p.toggleWatch(s)}><Icon name="plus" size={16} />{s}</button>)}</div>
          </div>
        )}
        {p.watch.length > 0 && !cards.length && <div className="card quiet"><p>{p.stocks.length ? 'No changes surfaced for the names you follow.' : p.screenFailed ? 'The company list is unavailable.' : 'Loading your names…'}</p></div>}
        {cards.length > 0 && <ul className="nb-deck" role="list" tabIndex={0} aria-label={`${cards.length} updates on your names`}>{cards.map((c, i) => <li key={cardKey(c)}><FeedCard c={c} {...p} i={i} /></li>)}</ul>}
      </section>

      {!tiles.length && !p.screenFailed && <div className="price-map nb-map-wait" aria-hidden="true" />}
      <PriceMap title="Large caps" rows={tiles} open={p.open} state={p.liveState} offline={p.offline} largeCaps />
      <ScoreRadar stocks={p.stocks} live={p.live} watch={p.watch} open={p.open} stamp={liveStamp(p.live)} market={p.offline || !p.liveState ? 'unknown' : p.liveState.phase === 'continuous' || p.liveState.phase === 'auction' ? 'open' : 'closed'} />
      <NotebookIndex {...p} />

      <Desk names={[...p.watch.filter(s => p.bySym.has(s)), ...p.stocks.map(s => s.sym)]}
        summary={p.watch.some(s => p.bySym.has(s)) ? "Compare a company you follow" : "Explore trend, peers and risk"} open={p.open} />
      <BooksPnl />
    </>
  );
}

/* The paper books' smart P&L (24 Dec 2026, owner's ask): each book's own published summary via /api/pnl (worker/pnl.js), read once
   when the home opens. A book that does not answer is named; nothing is filled in. */
function BooksPnl() {
  const [s, setS] = useState<{ state: 'loading' | 'ready' | 'failed'; books: Brief[]; missing: string[] }>({ state: 'loading', books: [], missing: [] });
  useEffect(() => {
    const c = new AbortController();
    fetch('/api/pnl', { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j || !Array.isArray(j.books)) return setS({ state: 'failed', books: [], missing: [] });
      const names: Record<string, string> = { lockedfree: 'Rulebook', tripwire: 'Tripwire' };
      setS({ state: j.books.length ? 'ready' : 'failed', books: j.books, missing: (j.missing ?? []).map((m: string) => names[m] ?? m) });
    }).catch((e) => { if (e?.name !== 'AbortError') setS({ state: 'failed', books: [], missing: [] }); });
    return () => c.abort();
  }, []);
  // Live estimate (28 Dec 2026): today's delayed prices on each book's open positions, every minute while the page is visible.
  const [live, setLive] = useState<{ books: Record<string, LiveBook>; open: boolean }>({ books: {}, open: false });
  useEffect(() => {
    const c = new AbortController();
    const load = () => fetch('/api/pnl-live', { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (j?.schema === 'pnl-live/1' && Array.isArray(j.books)) setLive({ books: Object.fromEntries(j.books.map((b: LiveBook) => [b.site, b])), open: !!j.marketOpen });
    }).catch(() => {});
    load();
    const id = window.setInterval(() => { if (!document.hidden) load(); }, 60_000);
    return () => { c.abort(); window.clearInterval(id); };
  }, []);
  return <BooksStrip books={s.books} state={s.state} missing={s.missing} live={live.books} open={live.open} />;
}

/* The notebook's index (21 Dec 2026, owner: "all 4 same design"): the home opens on the companies themselves, not an
   empty card. Four lenses over the daily screen, eight index cards each. Every figure is the screen's or the delayed
   quote's, dated in the company sheet; a lens with nothing to show says so. Ordering is a reading list, not advice. */
type Lens = 'score' | 'rise' | 'fall' | 'results';
const LENSES: [Lens, string][] = [['score', 'Highest score'], ['rise', 'Rising today'], ['fall', 'Falling today'], ['results', 'Results ahead']];
const LENS_NOTE: Record<Lens, string> = {
  score: "The daily screen's 0–100 blend of quality, growth, value and trend. A place to start reading, not a ranking to act on.",
  rise: 'Largest moves up on the latest delayed quote or screen close.',
  fall: 'Largest moves down on the latest delayed quote or screen close.',
  results: 'Companies with a results date in the next two weeks, soonest first.',
};
function useHeld(ids: string[], key: string): string[] {
  const held = useRef<Held | null>(null), [, wake] = useState(0);
  const now = held.current = holdOrder(held.current, key, () => ids, Date.now());
  const late = now.ids !== ids && now.ids.join() !== ids.join();
  useEffect(() => {
    if (!late) return;
    const id = window.setTimeout(() => wake((n) => n + 1), Math.max(0, now.at + HOLD_MS - Date.now()));
    return () => window.clearTimeout(id);
  }, [late, now]);
  return now.ids;
}
function NotebookIndex(p: Ctx) {
  const [lens, setLens] = useState<Lens>('score');
  const order = useMemo(() => {
    const all = p.stocks.map((s) => ({ s, q: quoteOf(s, p.live.get(s.sym)) }));
    if (lens === 'score') return all.filter((x) => x.s.comp != null).sort((a, b) => b.s.comp! - a.s.comp!).slice(0, 8);
    const comparable = p.live.size ? all.filter(x => x.q.live) : all;
    if (lens === 'rise') return comparable.filter((x) => x.q.pct != null && x.q.pct > 0).sort((a, b) => b.q.pct! - a.q.pct!).slice(0, 8);
    if (lens === 'fall') return comparable.filter((x) => x.q.pct != null && x.q.pct < 0).sort((a, b) => a.q.pct! - b.q.pct!).slice(0, 8);
    if (!p.now) return [];
    const today = new Date(p.now + 330 * 60_000).toISOString().slice(0, 10);
    const until = new Date(p.now + 330 * 60_000 + 14 * 86_400_000).toISOString().slice(0, 10);
    return all.filter((x) => x.s.next && x.s.next >= today && x.s.next <= until).sort((a, b) => a.s.next!.localeCompare(b.s.next!) || (b.s.mcap ?? 0) - (a.s.mcap ?? 0)).slice(0, 8);
  }, [p.stocks, p.live, lens, p.now]);
  const ids = useMemo(() => order.map((x) => x.s.sym), [order]);
  const rows = useHeld(ids, `${lens}|${p.stocks.length}|${p.live.size > 0}`).flatMap((sym) => p.bySym.get(sym) ?? []).map((s) => ({ s, q: quoteOf(s, p.live.get(s.sym)) }));
  return (
    <section className="nb-index" aria-labelledby="h-index">
      <div className="sec-head"><h2 id="h-index">The index</h2><a className="link" href="/screen/">All {p.stocks.length ? p.stocks.length.toLocaleString('en-IN') : ''} companies</a></div>
      <div className="nb-lenses" role="tablist" aria-label="Read the index by">
        {LENSES.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={lens === k} onClick={() => setLens(k)}>{label}</button>)}
      </div>
      <p className="nb-index-note">{LENS_NOTE[lens]}</p>
      <ol className="nb-cards" key={lens} aria-label={LENSES.find((x) => x[0] === lens)![1]}>
        {!p.stocks.length && Array.from({ length: 4 }, (_, i) => <li key={i} className="nb-card nb-card-skel" aria-hidden="true" />)}
        {p.stocks.length > 0 && !rows.length && <li className="nb-card-empty">{lens === 'results' ? 'No results dates in the next two weeks on the screen.' : 'No company moved this way on the latest prices.'}</li>}
        {rows.map(({ s, q }, k) => (
          <li key={s.sym}>
            <button type="button" className="nb-card" data-sym={s.sym} title={q.live ? quoteBasis(q.t, p.markSession) : closeBasis(s.asOf, p.asOf, s.priceStale)} onClick={() => p.open(s.sym)}>
              <span className="nb-card-no">No. {k + 1}</span>
              <ScoreRing v={s.comp} />
              <b className="nb-card-sym">{s.sym}</b>
              {s.name.toUpperCase() !== s.sym && <small className="nb-card-name">{s.name}</small>}
              {lens !== 'results' && !q.live && <small className="nb-close">Close · {s.asOf ? plainDay(s.asOf) : 'date unavailable'}</small>}
              <span className="nb-card-foot">{lens === 'results' && s.next
                ? <span className="nb-card-date">Reports {new Date(s.next + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</span>
                : <><Roll key={q.live ? 'trade' : 'close'} className="nb-card-px" value={q.px} prefix="₹" /><Chg v={q.pct} /></>}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
/** The screen score as a ring: the arc is the score out of 100, the number sits inside. No score, no arc. */
function ScoreRing({ v }: { v: number | null }) {
  return (
    <span className="nb-ring" role="img" aria-label={v == null ? 'No screen score' : `Screen score ${Math.round(v)} of 100`}>
      <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" pathLength={100} className="nb-ring-bg" />{v != null && <circle cx="20" cy="20" r="16" pathLength={100} className="nb-ring-arc" strokeDasharray={`${Math.max(0, Math.min(100, v)).toFixed(1)} 100`} />}</svg>
      <b>{v == null ? '–' : Math.round(v)}</b>
    </span>
  );
}

/* ─────────────── Companies ─────────────── */
function Companies(p: Ctx & { find: () => void }) {
  return (
    <>
      <nav className="nb-quick" aria-label="Company research">{[['/screen/', 'Full screen'], ['/compare/', 'Compare'], ['/calendar/', 'Results ahead'], ['/funds/', 'Funds']].map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>
      <Screen {...p} />
    </>
  );
}

/* ─────────────── Reads ─────────────── */
/** The edition's companies at a glance: two of each study's own figures, what it says to watch, and the company's score and
 *  price today from the screen. Nothing here is new prose; the figures are the study's, the price and score the screen's. */
function EditionList(p: Ctx & { studies: EdStudy[]; edition: string | null }) {
  if (!p.studies.length) return null;
  return (
    <section className="card nb-ed" aria-labelledby="h-ed">
      <div className="card-head"><h2 id="h-ed">In this edition</h2><span className="muted">{p.studies.length} {p.studies.length === 1 ? 'study' : 'studies'}</span></div>
      <ol className="nb-ed-list">{p.studies.map((x, i) => { const st = p.bySym.get(x.sym); const qq = st ? quoteOf(st, p.live.get(x.sym)) : null; return (
        <li key={x.sym}>
          <a href={x.href}>
            <span className="nb-ed-n" aria-hidden="true">{i + 1}</span>
            <span className="nb-ed-main">
              <b>{x.name}</b>
              <small>{[x.industry, x.minutes ? `${x.minutes} min read` : null, x.label].filter(Boolean).join(' · ')}</small>
              {x.tiles.length > 0 && <span className="nb-ed-tiles">{x.tiles.map((t) => <span key={t.label}><em>{t.label}</em>{t.figure}</span>)}</span>}
              {x.watch.length > 0 && <small className="nb-ed-watch">Watch: {x.watch.join(' · ')}</small>}
            </span>
            <span className="nb-ed-side">{st?.comp != null && <span className="nb-ed-score" title="Alpha score">{Math.round(st.comp)}</span>}{qq?.pct != null && <Chg v={qq.pct} />}</span>
          </a>
        </li>
      ); })}</ol>
      <p className="muted nb-ed-foot">Figures are the study's own. The score is Alpha's rules-based screen; the move is {p.live.size ? 'a delayed quote' : 'from the last close'}.</p>
    </section>
  );
}
function Reads(p: Ctx & { study?: Study; leadNews: News[]; newsFailed: boolean; studies: EdStudy[]; edition: string | null }) {
  return (
    <>
      <StudyCard study={p.study} />
      <EditionList {...p} />
      {/* 1 Jan 2027: the Radar card was removed from Today on 31 Dec but this tab still called it, so the Reads tab rendered
          nothing. The live market now sits in this row as a link, like the status row's. */}
      <nav className="nb-quick" aria-label="Reads">{[['/reads/', 'Every study'], ['/review/', 'What changed'], [RADAR, 'Live market in Radar']].map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>
    </>
  );
}
const cardKey = (c: Card) => c.kind === 'trip' ? 't' + c.trip.id : c.kind === 'news' ? 'n' + c.news.link : c.kind + c.sym;
const heat = (v: number) => { const k = Math.max(-1, Math.min(1, v / 3)); return k >= 0 ? `color-mix(in oklab, var(--up) ${Math.round(k * 70)}%, var(--tile))` : `color-mix(in oklab, var(--down) ${Math.round(-k * 70)}%, var(--tile))`; };

function FeedCard({ c, i, ...p }: Ctx & { c: Card; i: number }) {
  const style = { '--i': i } as CSSProperties;
  if (c.kind === 'trip') return (
    <button type="button" className="card fc fc-trip" data-sym={c.trip.sym} style={style} onClick={() => p.open(c.trip.sym)}>
      <span className="fc-tag"><Icon name="trips" size={16} />Trip condition met</span>
      <strong>{c.trip.sym} {tripLabel(c.trip)}</strong>
      <span className="fc-big"><Roll value={c.px} prefix="₹" /></span><span className="muted">{p.live.get(c.trip.sym) ? quoteBasis(p.live.get(c.trip.sym)?.t, p.markSession) : closeBasis(p.bySym.get(c.trip.sym)?.asOf, p.asOf, p.bySym.get(c.trip.sym)?.priceStale)}</span>
    </button>
  );
  if (c.kind === 'mover') { const s = p.bySym.get(c.sym)!; return (
    <button type="button" className="card fc" data-sym={c.sym} style={style} onClick={() => p.open(c.sym)}>
      <span className="fc-tag">{c.pct > 0 ? 'Big gain' : 'Big fall'} on a name you follow</span>
      <strong>{s.name}</strong>
      <span className="fc-row"><span className="fc-big"><Roll value={quoteOf(s, p.live.get(c.sym)).px} prefix="₹" /></span><Chg v={c.pct} solid /></span><span className="muted">{p.live.get(c.sym) ? quoteBasis(p.live.get(c.sym)?.t, p.markSession) : closeBasis(s.asOf, p.asOf, s.priceStale)}</span>
    </button>
  ); }
  if (c.kind === 'results') return (
    <button type="button" className="card fc" data-sym={c.sym} style={style} onClick={() => p.open(c.sym)}>
      <span className="fc-tag">Results date</span>
      <strong>{p.bySym.get(c.sym)?.name ?? c.sym} reports on {new Date(c.date + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })}</strong>
    </button>
  );
  return (
    <a className="card fc" style={style} href={c.news.link} target="_blank" rel="noopener noreferrer">
      <span className="fc-tag">News on {c.syms.join(', ')} · {c.news.source} · {fmt.ago(c.news.at, p.now)}</span>
      <strong>{c.news.title}</strong>
    </a>
  );
}

function NewsRow({ n, ...p }: Ctx & { n: News }) {
  const syms = p.match(n);
  return (
    <li>
      <a href={n.link} target="_blank" rel="noopener noreferrer">
        <span className="news-meta"><em>{topicOf(n)}</em>{n.source} · {p.now ? fmt.ago(n.at, p.now) : ''}</span>
        <strong>{n.title}</strong>
      </a>
      {syms.length > 0 && <span className="news-syms">{syms.map((s) => <button type="button" key={s} onClick={() => p.open(s)}>{s} <Chg v={quoteOf(p.bySym.get(s)!, p.live.get(s)).pct} /></button>)}</span>}
    </li>
  );
}

/* The whole tracked universe, sortable and filterable: the old Alpha's screen, in the app. */
type SortKey = 'comp' | 'pct' | 'r1m' | 'mcap' | 'pe' | 'roce';
const SORTS: { k: SortKey; label: string; asc?: boolean }[] = [
  { k: 'comp', label: 'Score' }, { k: 'pct', label: 'Day move' }, { k: 'r1m', label: '1 month' },
  { k: 'mcap', label: 'Market value' }, { k: 'pe', label: 'Lowest P/E', asc: true }, { k: 'roce', label: 'ROCE' },
];
const BANDS = [{ k: 4, label: '70+' }, { k: 3, label: '60s' }, { k: 2, label: '50s' }, { k: 1, label: '40s' }, { k: 0, label: 'Under 40' }];
const bandOf = (v: number | null | undefined) => v == null ? -1 : v >= 70 ? 4 : v >= 60 ? 3 : v >= 50 ? 2 : v >= 40 ? 1 : 0;
/** How the list's companies spread across Alpha score bands, as bars; a tap keeps one band (the sector and the filter still apply). */
function ScoreBands({ rows, band, pick }: { rows: Stock[]; band: number | null; pick: (b: number | null) => void }) {
  const counts = BANDS.map((b) => ({ ...b, n: rows.filter((s) => bandOf(s.comp) === b.k).length }));
  const max = Math.max(1, ...counts.map((c) => c.n));
  if (!rows.length && band == null) return null;
  return (
    <section className="nb-bands" aria-label="Companies by Alpha score">
      <div className="nb-bands-head"><span>Alpha score bands</span>{band != null && <button type="button" className="link" onClick={() => pick(null)}>Show every band</button>}</div>
      <div className="nb-bands-row" role="group">{counts.map((c) => (
        <button key={c.k} type="button" aria-pressed={band === c.k} data-k={c.k} onClick={() => pick(band === c.k ? null : c.k)} aria-label={`Score ${c.label}: ${c.n} companies`}>
          <svg viewBox="0 0 10 40" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y={40 - Math.max(1.5, (c.n / max) * 40)} width="10" height={Math.max(1.5, (c.n / max) * 40)} rx="1.5" /></svg>
          <b>{c.n}</b><small>{c.label}</small>
        </button>
      ))}</div>
    </section>
  );
}
function Screen(p: Ctx) {
  const [published, setPublished] = useState(false);
  const shownQuotes=published ? EMPTY : p.live;
  const [sort, setSort] = useState<SortKey>('comp');
  const [sector, setSector] = useState('All');
  const [text, setText] = useState('');
  const [shown, setShown] = useState(40);
  const [band, setBand] = useState<number | null>(null);
  const sectorsList = useMemo(() => ['All', ...[...new Set(p.stocks.map((s) => s.sector).filter((x): x is string => !!x))].sort()], [p.stocks]);
  const val = (s: Stock): number | null => sort === 'pct' ? quoteOf(s, shownQuotes.get(s.sym)).pct : sort === 'pe' ? (s.pe != null && s.pe > 0 ? s.pe : null) : s[sort as 'comp' | 'r1m' | 'mcap' | 'roce'];
  const pool = useMemo(() => { const t = text.trim().toUpperCase(); return p.stocks.filter((s) => (sector === 'All' || s.sector === sector) && (!t || s.sym.includes(t) || s.name.toUpperCase().includes(t))); }, [p.stocks, sector, text]);
  const order = useMemo(() => {
    const t = text.trim().toUpperCase();
    const asc = SORTS.find((x) => x.k === sort)?.asc;
    return p.stocks
      .filter((s) => (sector === 'All' || s.sector === sector) && (!t || s.sym.includes(t) || s.name.toUpperCase().includes(t)))
      .filter((s) => band == null || bandOf(s.comp) === band)
      .map((s) => ({ s, v: val(s) }))
      .sort((a, b) => (a.v == null ? 1 : b.v == null ? -1 : asc ? a.v - b.v : b.v - a.v));
  }, [p.stocks, shownQuotes, sort, sector, text, band]);
  const ids = useMemo(() => order.map((x) => x.s.sym), [order]);
  const rows = useHeld(ids, [sort, sector, text, band, published, p.stocks.length, shownQuotes.size > 0].join('|')).flatMap((sym) => p.bySym.get(sym) ?? []).map((s) => ({ s, v: val(s) }));
  useEffect(() => setShown(40), [sort, sector, text, band]);
  const show = (v: number | null) => v == null ? '—' : sort === 'pct' || sort === 'r1m' ? fmt.pct(v, 1) : sort === 'mcap' ? fmt.cr(v) : sort === 'roce' ? `${v.toFixed(1)}%` : sort === 'pe' ? v.toFixed(1) : Math.round(v).toString();
  return (
    <>
      <section className="screen-bar" aria-label="Sort and filter">
        <div className="screen-line">
          <label className="screen-find"><Icon name="search" size={18} /><input type="search" value={text} onChange={(e) => setText(e.currentTarget.value)} placeholder="Filter this list" aria-label="Filter by name or symbol" /></label>
          <label className="screen-pick"><span className="sr">Sector</span><select value={sector} onChange={(e) => setSector(e.currentTarget.value)}>{sectorsList.map((x) => <option key={x} value={x}>{x === 'All' ? 'All sectors' : x}</option>)}</select></label>
        </div>
        <div className="seg seg-sm" role="tablist" aria-label="Sort by">{SORTS.map((x) => <button key={x.k} type="button" role="tab" aria-selected={sort === x.k} onClick={() => setSort(x.k)}>{x.label}</button>)}</div>
      </section>
      <div className="screen-basis">
        <PriceBasis close={published} change={setPublished} checkedAt={p.liveState?.checkedAt} />
        <p className="muted">{rows.length.toLocaleString('en-IN')} companies · {published ? `Last published close · ${p.asOf ?? 'see dates below'}` : p.offline ? 'Offline · dated closes' : shownQuotes.size ? `${shownQuotes.size} delayed ${p.liveState?.phase==='closed'?'last trades':'quotes'} · other rows show dated closes` : p.liveState?.phase==='closed' && p.asOf && p.liveState.markSession===p.asOf ? 'Market closed · published closes · '+p.asOf : p.liveState?.checkedAt ? 'No newer quotes · dated closes' : 'Checking prices…'}</p>
      </div>
      <ScoreBands rows={pool} band={band} pick={setBand} />
      <section className="card list" aria-label="Companies">
        {!p.stocks.length && <p className="muted">{p.screenFailed ? 'Company screen unavailable.' : 'Loading companies…'}</p>}
        {rows.slice(0, shown).map(({ s, v }, k) => { const qq = quoteOf(s, shownQuotes.get(s.sym)); return (
          <div className="qrow" key={s.sym} data-sym={s.sym}>
            <button type="button" className="qrow-hit" onClick={() => p.open(s.sym)}>
              <span className="rank">{k + 1}</span>
              <span className="qrow-name"><b>{s.sym}</b>{s.name.toUpperCase() !== s.sym && <small>{s.name}</small>}{qq.px == null ? <small>Price unavailable</small> : !qq.live && (s.priceStale || (s.asOf && p.asOf && s.asOf !== p.asOf)) ? <small>{closeBasis(s.asOf, p.asOf, s.priceStale)}</small> : null}</span>
              <span className="metric">{show(v)}</span>
              <span className="qrow-px"><Roll value={qq.px} /><Chg v={qq.pct} /></span>
            </button>
          </div>
        ); })}
        {shown < rows.length && <button type="button" className="btn btn-ghost wide" onClick={() => setShown((x) => x + 60)}>Show more ({(rows.length - shown).toLocaleString('en-IN')} left)</button>}
      </section>
    </>
  );
}

const RADAR = 'https://radar.askakshay.com';
/* ─────────────── Watch ─────────────── */
function Watch(p: Ctx & { find: () => void }) {
  return (
    <>
      <WatchList {...p} />
      <button type="button" className="btn btn-ghost wide" onClick={p.find}><Icon name="plus" size={18} />Add a company</button>
      <Trips {...p} />
      <nav className="nb-quick" aria-label="Your desk">{[['/desk/', 'Notes and journal'], ['/review/', 'What changed'], ['/tools/', 'Tools']].map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>
    </>
  );
}
/** The side rail's second card on a wide screen: the next results dates, followed companies marked. */
function ResultsAhead(p: Ctx) {
  const rows = useMemo(() => {
    if (!p.now) return [];
    const today = new Date(p.now + 330 * 60_000).toISOString().slice(0, 10);
    return p.stocks.filter((s) => s.next && s.next >= today)
      .sort((a, b) => a.next!.localeCompare(b.next!) || (b.mcap ?? 0) - (a.mcap ?? 0)).slice(0, 7);
  }, [p.stocks, p.now]);
  if (!rows.length) return null;
  return (
    <section className="card list compact ahead" aria-labelledby="h-ahead">
      <div className="card-head"><h2 id="h-ahead">Results ahead</h2></div>
      <ul>{rows.map((s) => (
        <li key={s.sym}><button type="button" onClick={() => p.open(s.sym)}>
          <time dateTime={s.next!}><b>{Number(s.next!.slice(8))}</b>{new Date(s.next + 'T00:00:00Z').toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' })}</time>
          <span><b>{s.sym}</b><small>{p.watch.includes(s.sym) ? 'You follow this' : s.name.toUpperCase() !== s.sym ? s.name : s.sector}</small></span>
        </button></li>
      ))}</ul>
    </section>
  );
}
function WatchList(p: Ctx & { compact?: boolean; find?: () => void }) {
  const rows = p.watch.map((s) => p.bySym.get(s)).filter((s): s is Stock => !!s);
  return (
    <section className={`card list ${p.compact ? 'compact' : ''}`} aria-label="My Names">
      {p.compact && <div className="card-head"><h2>My Names</h2><button type="button" className="link" onClick={() => p.go('watch')}>Edit</button></div>}
      {!rows.length && <p className="muted">{p.compact ? 'Names you follow show here with dated prices.' : 'You do not follow any companies yet. Add one and its price, news and results date follow you around the app.'}</p>}
      {!rows.length && p.find && p.compact && <button type="button" className="link" onClick={p.find}>Find a company</button>}
      {rows.map((s) => <SwipeRow key={s.sym} s={s} {...p} />)}
    </section>
  );
}
/** Swipe a row left to unfollow (a quick flick is enough); a tap opens the company. */
function SwipeRow({ s, ...p }: Ctx & { s: Stock; compact?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const d = useRef<{ x: number; t: number; dx: number; on: boolean } | null>(null);
  const qq = quoteOf(s, p.live.get(s.sym));
  const end = () => {
    const g = d.current; d.current = null; if (!g || !el.current) return;
    const v = -g.dx / Math.max(1, performance.now() - g.t);
    el.current.style.transform = '';
    el.current.removeAttribute('data-dragging');
    if (g.dx < -120 || (g.on && v > 0.6)) p.toggleWatch(s.sym);
  };
  return (
    <div className="swipe">
      <span className="swipe-under" aria-hidden="true">Unfollow</span>
      <div ref={el} className="qrow" data-sym={s.sym}
        onPointerDown={(e) => { if (e.pointerType !== 'mouse' && !d.current) d.current = { x: e.clientX, t: performance.now(), dx: 0, on: false }; }}
        onPointerMove={(e) => { const g = d.current; if (!g || !el.current) return; g.dx = Math.min(0, e.clientX - g.x); if (g.dx < -8) { g.on = true; el.current.setAttribute('data-dragging', ''); el.current.style.transform = `translateX(${g.dx}px)`; } }}
        onPointerUp={end} onPointerCancel={end}>
        <button type="button" className="qrow-hit" onClick={() => { if (!el.current?.hasAttribute('data-dragging')) p.open(s.sym); }}>
          <span className="qrow-name"><b>{s.sym}</b>{s.name.toUpperCase() !== s.sym && <small>{s.name}</small>}<small>{qq.px == null ? 'Price unavailable' : qq.live ? quoteBasis(qq.t, p.markSession) : closeBasis(s.asOf, p.asOf, s.priceStale)}</small></span>
          <span className="qrow-px"><Roll value={qq.px} /><Chg v={qq.pct} solid /></span>
        </button>
      </div>
    </div>
  );
}

/* ─────────────── Trips ─────────────── */
function Trips(p: Ctx) {
  return (
    <>
      <section className="card" aria-labelledby="h-mytrips">
        <div className="card-head"><h2 id="h-mytrips">Your trips</h2><span className="muted">On this device</span></div>
        <p className="muted">{TRIP_LIMIT}</p>
        {!p.trips.length && <p className="muted">A trip is a condition you set on a company: it rises above a price, falls below one, or moves a set % in a day. Open any company and tap “Set a trip”.</p>}
        <ul className="trips">
          {p.trips.map((t) => { const s = p.bySym.get(t.sym); const qq = s ? quoteOf(s, p.live.get(t.sym)) : null; const st = tripState(t, qq?.px ?? null, qq?.pct ?? null); return (
            <li key={t.id} data-sym={t.sym} data-hit={st.hit || undefined}>
              <button type="button" className="trip-main" onClick={() => p.open(t.sym)}>
                <span className="trip-state">{st.hit ? 'Condition met' : st.known ? 'Waiting' : 'No usable price'}</span>
                <b>{t.sym} {tripLabel(t)}</b>
                <small>{qq?.px != null ? `₹${fmt.px(qq.px)}${st.gap != null && !st.hit ? ` · ${Math.abs(st.gap).toFixed(1)}${t.kind === 'move' ? ' points' : '%'} away` : ''} · ${qq.live ? quoteBasis(qq.t, p.markSession) : closeBasis(s?.asOf, p.asOf, s?.priceStale)}` : ''}</small>
              </button>
              <button type="button" className="trip-x" aria-label={`Delete trip on ${t.sym}`} onClick={() => p.dropTrip(t.id)}><Icon name="close" size={18} /></button>
            </li>
          ); })}
        </ul>
      </section>
    </>
  );
}

const dateShort = (iso: string) => new Date(iso.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/* ─────────────── Company sheet ─────────────── */
function StockSheet({ sym, addTrip, ...p }: Ctx & { sym: string; addTrip: (t: Omit<Trip, 'id' | 'made'>) => void }) {
  const s = p.bySym.get(sym);
  const qq = s ? quoteOf(s, p.live.get(sym)) : null;
  const [tripOpen, setTripOpen] = useState(false);
  const tick = p.live.get(sym);
  // The session line follows the existing visible-tab checks once a minute; between them each new trade extends it.
  const minute = Math.floor((p.liveState?.checkedAt ?? 0) / 60000);
  const pull = useMemo(() => { let at = -1, last: Promise<Series | null> | null = null; return (m: number) => { if (!last || m > at) { at = m; last = loadDay(sym); } return last; }; }, [sym]);
  const [bars, setBars] = useState<{ sym: string; day: Series } | null>(null);
  useEffect(() => {
    let active = true;
    pull(minute).then((day) => { if (active && day) setBars((old) => (old?.sym === sym && (day.t.at(-1) ?? 0) < (old.day.t.at(-1) ?? 0) ? old : { sym, day })); });
    return () => { active = false; };
  }, [pull, minute, sym]);
  const session = useMemo(() => (bars?.sym === sym ? { day: followIntraday(bars.day, tick) } : undefined), [bars, tick, sym]);
  // The price sets come with the chart engine (31 Dec 2026): fetched when a chart opens, not with the home.
  const chartLoad = useMemo(() => { const daily = import('../lib/price-sets.ts').then((m) => m.priceSets(sym, s?.price, s?.asOf)); return (set: SetId, signal: AbortSignal) => (set === 'day' ? pull(-1) : daily.then((f) => f(set, signal))); }, [pull, sym, s?.price, s?.asOf]);
  const news = useMemo(() => p.news.filter((n) => p.match(n).includes(sym)).slice(0, 4), [p.news, p.match, sym]);
  const pos = usePositions(sym), layers = usePositionLayers(pos.list);
  const rb = pos.list?.some((x) => x.book === 'Rulebook') ? [] : p.hub?.rulebook?.bySym[sym] ?? [];
  /* The move in context: its size against the stock's usual daily range, and its sector's median on the same basis
     (live quotes against live quotes, the close against the close), never one basis against the other. */
  const why = useMemo(() => {
    if (!s || !qq) return [];
    const same = s.sector ? p.stocks.filter((o) => o.sector === s.sector).map((o) => quoteOf(o, p.live.get(o.sym))).filter((z) => z.live === qq.live && typeof z.pct === 'number' && Number.isFinite(z.pct)).map((z) => z.pct as number).sort((a, b) => a - b) : [];
    const m = same.length >> 1, median = same.length % 2 ? same[m] : (same[m - 1] + same[m]) / 2;
    return moveContext(qq.pct, s.atr, s.sector && same.length >= 5 ? { name: s.sector, median, n: same.length } : null, false);
  }, [s, qq?.pct, qq?.live, p.stocks, p.live]);
  if (!s) return <div className="ss"><h2 className="ss-name">{sym}</h2><p className="muted">{p.screenFailed ? 'The company list is unavailable.' : p.stocks.length ? 'This company is not in the current published list.' : 'Loading company details…'}</p></div>;
  const following = p.watch.includes(sym);
  return (
    <div className="ss" data-sym={sym}>
      <p className="ss-kicker">{sym} · {s.sector ?? 'Sector not published'}</p>
      <h2 className="ss-name">{s.name}</h2>
      <Research sym={sym} key={sym} />
      <div className="ss-price"><Roll value={qq?.px} prefix="₹" /><Chg v={qq?.pct} solid /></div>
      {why.length > 0 && <p className="ss-why">{why.join(' · ')}</p>}
      <p className="ss-why">{qq?.px == null ? 'Price unavailable.' : qq.live ? quoteBasis(qq.t, p.markSession) : closeBasis(s.asOf, p.asOf, s.priceStale)}</p>

      <OpenTrades state={pos} live={tick} />
      <PowerChart id={sym} name={sym} size="sheet" range="MAX" data={session} load={chartLoad} live={tick} {...layers} markersLabel="Paper buys and sells" defaultLayers={POSITION_LAYERS} layersKey="alpha-chart-layers-v1" styleKey="alpha-chart-style-v1" />
      <PositionSummary state={pos} live={tick} />

      <div className="ss-actions">
        <button type="button" className={`btn ${following ? 'btn-ghost' : 'btn-solid'}`} onClick={() => p.toggleWatch(sym)} aria-pressed={following}>{following ? 'Following' : 'Follow'}</button>
        <button type="button" className="btn btn-ghost" onClick={() => setTripOpen((v) => !v)} aria-expanded={tripOpen}><Icon name="trips" size={18} />Set a trip</button>
        <a className="btn btn-ghost" href={`/company/${encodeURIComponent(sym.replace(/&/g, '_'))}/`}>Full research</a>
      </div>
      {tripOpen && <TripForm sym={sym} px={qq?.px ?? null} onSave={(t) => { addTrip(t); setTripOpen(false); }} />}

      <div className="ss-grid">
        <Fact k="Market value" v={fmt.cr(s.mcap)} /><Fact k="P/E" v={s.pe == null ? '—' : s.pe.toFixed(1)} /><Fact k="ROCE" v={s.roce == null ? '—' : `${s.roce.toFixed(1)}%`} />
        <Fact k="1 month" v={fmt.pct(s.r1m, 1)} tone={tone(s.r1m)} /><Fact k="RSI (14)" v={s.rsi == null ? '—' : s.rsi.toFixed(0)} /><Fact k="Next results" v={s.next ? dateShort(s.next) : '—'} />
      </div>
      <section className="ss-sec" aria-label="Screen scores">
        <h3>How the daily screen scores it <small>0–100</small></h3>
        <Meter label="Quality" v={s.q} /><Meter label="Growth" v={s.g} /><Meter label="Value" v={s.v} /><Meter label="Trend" v={s.tech} />
      </section>
      {rb.length > 0 && (
        <section className="ss-sec"><h3>In the Rulebook</h3><ul className="ss-links">{rb.map((x) => <li key={x.href}><a href={x.href} target="_blank" rel="noopener">{x.text}<Icon name="out" size={14} /></a></li>)}</ul></section>
      )}
      {news.length > 0 && (
        <section className="ss-sec"><h3>In the news</h3><ul className="news">{news.map((n) => <li key={n.link}><a href={n.link} target="_blank" rel="noopener noreferrer"><span className="news-meta">{n.source} · {fmt.ago(n.at, p.now)}</span><strong>{n.title}</strong></a></li>)}</ul></section>
      )}
    </div>
  );
}
const POSITION_LAYERS = ['levels', 'markers'];
function Fact({ k, v, tone: t }: { k: string; v: string; tone?: string }) {
  return <div className="fact"><span>{k}</span><b data-tone={t}>{v}</b></div>;
}
function TripForm({ sym, px, onSave }: { sym: string; px: number | null; onSave: (t: Omit<Trip, 'id' | 'made'>) => void }) {
  const [kind, setKind] = useState<TripKind>('above');
  const def = (k: TripKind) => (k === 'move' ? '3' : px ? String(Math.round(px * (k === 'above' ? 1.05 : 0.95))) : '');
  const [val, setVal] = useState(def('above'));
  const n = Number(val);
  const ok = Number.isFinite(n) && n > 0 && (kind !== 'move' || n <= 20);
  return (
    <form className="trip-form" aria-describedby="alpha-trip-limit" onSubmit={(e) => { e.preventDefault(); if (ok) onSave({ sym, kind, level: n }); }}>
      <div className="seg seg-sm" role="radiogroup" aria-label="Condition">
        {([['above', 'Rises above'], ['below', 'Falls below'], ['move', 'Moves %']] as [TripKind, string][]).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); setVal(def(k)); }}>{l}</button>)}
      </div>
      <label>{kind === 'move' ? 'Day move, either way (%)' : 'Price (₹)'}<input inputMode="decimal" value={val} onChange={(e) => setVal(e.currentTarget.value.replace(/[^0-9.]/g, ''))} /></label>
      <p className="muted alpha-trip-limit" id="alpha-trip-limit">{TRIP_LIMIT}</p>
      <button className="btn btn-solid" type="submit" disabled={!ok} aria-describedby="alpha-trip-limit">Save trip</button>
    </form>
  );
}

/* ─────────────── Find ─────────────── */
function Finder({ stocks, watch, onPick, onClose }: { stocks: Stock[]; watch: string[]; onPick: (s: string) => void; onClose: () => void }) {
  const [t, setT] = useState('');
  const [i, setI] = useState(0);
  const res = useMemo(() => search(stocks, t), [stocks, t]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const previous = document.activeElement as HTMLElement | null; input.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => { document.removeEventListener('keydown', k); previous?.focus({ preventScroll: true }); }; }, [onClose]);
  useEffect(() => setI(0), [t]);
  return (
    <div className="finder" role="dialog" aria-modal="true" aria-label="Search companies">
      <div className="finder-scrim" onClick={onClose} />
      <div className="finder-box">
        <label className="finder-field"><Icon name="search" /><input ref={input} value={t} onChange={(e) => setT(e.currentTarget.value)} placeholder="Company or symbol" aria-label="Company or symbol" role="combobox" aria-expanded={res.length > 0} aria-controls="finder-list" aria-activedescendant={res[i] ? `fr-${res[i].sym}` : undefined}
          onKeyDown={(e) => { if (e.key === 'ArrowDown' && res.length) { e.preventDefault(); setI((x) => Math.min(res.length - 1, x + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } if (e.key === 'Enter' && res[i]) onPick(res[i].sym); }} />
          <button type="button" className="link" onClick={onClose}>Cancel</button></label>
        <ul id="finder-list" role="listbox">
          {res.map((s, k) => <li key={s.sym} id={`fr-${s.sym}`} role="option" aria-selected={k === i}><button type="button" tabIndex={-1} onClick={() => onPick(s.sym)} onPointerEnter={() => setI(k)}><b>{s.sym}</b><span>{s.name}</span>{watch.includes(s.sym) && <small>Following</small>}</button></li>)}
          {t && !res.length && <li className="muted">No company matches “{t}”.</li>}
          {!t && <li className="muted">Type a company name or symbol, for example “tata” or “HDFC”.</li>}
        </ul>
      </div>
    </div>
  );
}

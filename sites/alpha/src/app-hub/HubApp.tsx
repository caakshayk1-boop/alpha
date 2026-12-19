import { Desk, Research } from '@askakshay/ui/components/Desk.tsx';
/* Alpha app (/app/): one place for the market, your names, your trips and the Rulebook.
   Five tabs: Today (a feed about you), Markets, Watch, Trips, Rules. A company opens as a sheet; the
   morning / evening brief plays as a story. Every figure is from this site's own feeds; nothing is guessed. */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useHub, useLive, useNews, useOffline, useQuotes, useScreen, useSeen, useTrips, useWatch, loadSeries, type Quote, type Range, type Series } from './store.ts';
import { breadth, editionOf, feedCards, fmt, makeMatcher, movers, quoteOf, search, sectors, storySlides, tone, topicOf, todayNews, tripLabel, tripState, type Card, type LiveQ, type News, type Slide, type Stock, type Trip, type TripKind } from './rules.ts';
import { Chart, Chg, Icon, Meter, Roll, Sheet, Spark, Split, TabFab, useMedia, useNow } from '@askakshay/ui/app-kit/ui';
import { closeBasis, quoteBasis, TRIP_LIMIT } from './trust.ts';
import { ACTION, TABS, MORE, type Tab } from './nav.ts';
import { lastVisit, proShell } from '@askakshay/ui/pro/shell';

const STARTERS = ['RELIANCE', 'HDFCBANK', 'TCS', 'INFY', 'ICICIBANK', 'BHARTIARTL', 'ITC', 'LT'];
const EMPTY = new Map<string, LiveQ>();
const tabbable = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export default function HubApp() {
  const header = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [sym, setSym] = useState<string | null>(null);
  const [story, setStory] = useState<number | null>(null);
  const [finding, setFinding] = useState(false);
  const dismissFinder = useCallback(() => setFinding(false), []);
  const dismissMore = useCallback(() => setMore(false), []);
  const dismissStory = useCallback(() => setStory(null), []);
  const [toast, setToast] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const now = useNow(30_000);

  const screen = useScreen(), news = useNews(), hub = useHub(), quotes = useQuotes(), liveState = useLive();
  const offline = useOffline();
  const [watch, setWatch, watchReady] = useWatch();
  const [trips, setTrips] = useTrips();
  const [seen, setSeen] = useSeen();

  const stocks = screen.data?.stocks ?? [];
  const bySym = useMemo(() => new Map(stocks.map((s) => [s.sym, s])), [stocks]);
  const live = (liveState?.quotes as Map<string, LiveQ> | undefined) ?? EMPTY;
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
    if (!finding && !more && !sym && story == null) return;
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const dialog = [...document.querySelectorAll<HTMLElement>('.finder[role="dialog"],.story[role="dialog"],.sheet-wrap[data-open] .sheet[role="dialog"]')].at(-1);
      if (!dialog) return;
      const choices = [...dialog.querySelectorAll<HTMLElement>(tabbable)].filter(el => el.getClientRects().length && el.tabIndex >= 0);
      const first = choices[0], last = choices.at(-1), active = document.activeElement;
      if (!first || !last) { e.preventDefault(); dialog.focus(); }
      else if (e.shiftKey && (active === first || !choices.includes(active as HTMLElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !choices.includes(active as HTMLElement))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', trap);
    return () => document.removeEventListener('keydown', trap);
  }, [finding, more, sym, story != null]);

  /* a trip that goes off while you are here says so once */
  const fired = useRef<Map<string, boolean> | null>(null);
  useEffect(() => {
    if (!liveState || !bySym.size) return; // judge only once prices and the company list are in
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
  }, [trips, live, bySym, liveState]);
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
  const editionKey = now ? `${new Date(now + 330 * 60_000).toISOString().slice(0, 10)}-${editionOf(now)}` : '';
  const slides = useMemo(() => (now ? storySlides({
    now, nifty: nifty?.price != null ? { px: nifty.price, pct: nifty.pct ?? null } : null, stocks, live, watch, news: leadNews,
    world: ['spx', 'ndx', 'gold', 'brent', 'usdinr'].map((id) => q.get(id)).filter((x): x is Quote => !!x).map((x) => ({ name: x.name, pct: x.pct ?? null, px: x.price })),
  }) : []), [now, nifty, stocks, live, watch, leadNews, q]);
  const playStory = (i = 0) => { setStory(i); setSeen(editionKey); };

  const status = offline ? 'Offline on this device' : !liveState ? 'Checking market session' : liveState.phase === 'continuous' ? 'NSE session open' : liveState.phase === 'auction' ? 'NSE closing session' : 'NSE session closed';
  const ctx = { stocks, bySym, live, q, news: news.data ?? [], hub: hub.data, watch, trips, match, now: now ?? 0, open, toggleWatch, dropTrip, go, asOf, markSession, quoteHealth: quotes.health, offline, screenFailed: screen.failed };
  const active = TABS.find((t) => t.id === tab)!;

  // The askakshay Pro shell (19 Dec 2026), as on Tripwire and the Rulebook: sliding tab pill, glass header on scroll, cards
  // rising in on each tab, light and dark by hand. Started after hydration; the home scrolls inside .hub-main.
  useEffect(() => {
    proShell({ tabs: '.tabbar-m', active: ':scope > [aria-current]', main: '.hub-view', cards: '.hub-view > :is(section, .card, div, button)',
      scroller: '.hub-main', theme: true, page: () => document.querySelector('.hub-title')?.textContent });
  }, []);

  return (
    <div className="hub" data-desk="alpha" data-tab={tab}>
      <nav className="hub-rail" aria-label="Alpha app">
        <a className="hub-mark" href="/"><span aria-hidden="true">α</span>Alpha</a>
        {TABS.map((t) => (
          <button key={t.id} type="button" className="hub-tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.id} /><span>{t.label}</span>
            {t.id === 'trips' && trips.some((x) => { const s = bySym.get(x.sym); const qq = s ? quoteOf(s, live.get(x.sym)) : null; return qq ? tripState(x, qq.px, qq.pct).hit : false; }) && <i className="hub-dot" aria-label="A trip has gone off" />}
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
            <p className="hub-kicker">Alpha · Indian markets</p>
            <h1 className="hub-title">{tab === 'today' ? 'Market Today' : active.title}</h1>
          </div>
          <div className="hub-actions">
            <button type="button" className="hub-find" onClick={() => setFinding(true)} aria-label="Search companies"><Icon name="search" /></button>
            <button type="button" className="hub-find pro-theme" data-pro-theme aria-label="Switch between light and dark"><svg className="ico pro-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg><svg className="ico pro-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg></button>
            <button type="button" className="hub-find hub-more-btn" onClick={() => setMore(true)} aria-label="Explore Alpha"><Icon name="grid" /></button>
          </div>
        </header>
        <div className="pro-statusrow"><a className="pro-status" href="/status/"><i className="pro-dot hub-live" data-on={liveState?.phase === 'continuous' || undefined} aria-hidden="true" /><b>{status}</b></a></div>

        {offline && <p className="alpha-data-notice" role="status">Quotes cannot update while offline. Any saved figures keep their original dates.</p>}
        <div className="hub-view" key={tab}>
          {tab === 'today' && <Today {...ctx} leadNews={leadNews} newsFailed={news.failed} slides={slides} seen={seen === editionKey} edition={now ? editionOf(now) : 'Morning'} play={playStory} watchReady={watchReady} setWatch={setWatch} find={() => setFinding(true)} />}
          {tab === 'markets' && <Markets {...ctx} />}
          {tab === 'watch' && <Watch {...ctx} find={() => setFinding(true)} />}
          {tab === 'trips' && <Trips {...ctx} />}
          {tab === 'rules' && <Rules {...ctx} />}
        </div>
        {screen.failed && !stocks.length && <p className="hub-note">The company list could not be read just now. It will try again on its own.</p>}
        <p className="hub-foot">Delayed, unofficial prices from this site's own feeds; scores and lists are rules-based research, not advice. <a href="/about/">How Alpha works</a> · <a href="/privacy/">Privacy</a></p>
      </main>

      <aside className="hub-aside" aria-label="My Names">
        <WatchList {...ctx} compact />
      </aside>

      <nav className="tabbar-m" data-dock="" aria-label="Alpha app tabs">
        {/* The raised Find button sits in the middle, as on every inner page (19 Dec 2026): here it opens the finder in place. */}
        {TABS.map((t, i) => (
          <Fragment key={t.id}>
            {i === Math.floor(TABS.length / 2) && <TabFab label={ACTION.label} icon={ACTION.icon} onClick={() => setFinding(true)} />}
            <button type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
              <Icon name={t.id} /><span>{t.label}</span>
            </button>
          </Fragment>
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
      {story != null && slides.length > 0 && <Stories slides={slides} start={story} onClose={dismissStory} open={open} />}
      <div className="hub-toast" role="status" aria-live="polite" data-on={toast ? '' : undefined}>{toast}</div>
    </div>
  );
}

type Ctx = { stocks: Stock[]; bySym: Map<string, Stock>; live: Map<string, LiveQ>; q: Map<string, Quote>; news: News[]; hub: ReturnType<typeof useHub>['data']; watch: string[]; trips: Trip[]; match: (n: News) => string[]; now: number; asOf: string | null; markSession?: string; quoteHealth: ReturnType<typeof useQuotes>['health']; offline: boolean; screenFailed: boolean; open: (s: string) => void; toggleWatch: (s: string) => void; dropTrip: (id: string) => void; go: (t: Tab) => void };

/* ─────────────── Since your last visit ─────────────── */
// (19 Dec 2026, Pro shell) The Nifty 50 against what this device saw on its last visit. Read once per load and saved only
// when the page is hidden, so it stays on the device and a refresh never counts as a visit.
type Visit = { price: number | null };
function SinceVisit({ price }: { price: number | null }) {
  const [was, setWas] = useState<(Visit & { at?: number }) | null>(null);
  const v = useRef<ReturnType<typeof lastVisit<Visit>> | null>(null);
  useEffect(() => { v.current = lastVisit<Visit>('al:visit'); const b = v.current.before; if (b?.price != null && b.at && Date.now() - b.at > 30 * 60e3) setWas(b); }, []);
  useEffect(() => { if (price != null) v.current?.note({ price }); }, [price]);
  if (!was || was.price == null || price == null) return null;
  const d = price - was.price, pct = (d / was.price) * 100;
  return (
    <section className="card pro-since" aria-labelledby="h-since">
      <div className="card-head"><h2 id="h-since">Since your last visit</h2><span className="muted">{new Date(was.at!).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span></div>
      <ul className="pro-since-row">
        <li><small>Nifty 50 then</small><b>{fmt.px(was.price, 2)}</b></li>
        <li><small>Now</small><b>{fmt.px(price, 2)}</b></li>
        <li><small>Change</small><b data-tone={d > 0 ? 'up' : d < 0 ? 'down' : undefined}>{(d >= 0 ? '+' : '−') + fmt.px(Math.abs(d), 2)} ({(pct >= 0 ? '+' : '−') + Math.abs(pct).toFixed(2)}%)</b></li>
      </ul>
      <p className="muted">Kept only on this device. Nothing is sent.</p>
    </section>
  );
}

/* ─────────────── Today ─────────────── */
function Today(p: Ctx & { leadNews: News[]; newsFailed: boolean; slides: Slide[]; seen: boolean; edition: string; play: (i?: number) => void; watchReady: boolean; setWatch: (v: string[]) => void; find: () => void }) {
  const nifty = p.q.get('nifty');
  const b = useMemo(() => breadth(p.stocks, p.live), [p.stocks, p.live]);
  const delayedCount = useMemo(() => p.stocks.filter(s => Number.isFinite(p.live.get(s.sym)?.pct)).length, [p.stocks, p.live]);
  const breadthBasis = [delayedCount ? `${delayedCount} delayed day moves${p.markSession ? ` for ${p.markSession}` : ''} (Yahoo Finance)` : '', b.n > delayedCount ? `${b.n - delayedCount} published day moves${p.asOf ? ` for ${p.asOf}` : ' (date not reported)'} (Alpha screen)` : ''].filter(Boolean).join(' · ');
  const cards = useMemo(() => (p.now ? feedCards({ watch: p.watch, trips: p.trips, stocks: p.bySym, live: p.live, news: p.news, match: p.match, now: p.now }) : []), [p.watch, p.trips, p.bySym, p.live, p.news, p.match, p.now]);
  const sec = useMemo(() => sectors(p.stocks, p.live), [p.stocks, p.live]);
  const mv = useMemo(() => movers(p.stocks, p.live, 10000, 5), [p.stocks, p.live]);
  const rings: { label: string; kind: Slide['kind'] }[] = [{ label: p.edition, kind: 'open' }, { label: 'Sectors', kind: 'sectors' }, { label: 'Movers', kind: 'movers' }, { label: 'Yours', kind: 'yours' }, { label: 'World', kind: 'world' }, { label: 'News', kind: 'news' }];
  return (
    <>
      <section className="hero card" aria-label="Nifty 50">
        <div className="hero-head"><span>Nifty 50</span><Chg v={nifty?.pct} solid /></div>
        {nifty?.price == null && !p.offline && p.quoteHealth !== 'failed' ? <span className="hero-num pro-skel" role="status" aria-label="Loading the Nifty 50 quote">25,000.00</span> : <Roll className="hero-num" value={nifty?.price} dp={2} />}
        <p className="hero-sub">{nifty?.prev != null && nifty.price != null ? <>{nifty.price >= nifty.prev ? 'Up' : 'Down'} {fmt.px(Math.abs(nifty.price - nifty.prev))} points vs previous close{nifty.dayLo != null && nifty.dayHi != null && <> · quoted session range {fmt.px(nifty.dayLo)} – {fmt.px(nifty.dayHi)}</>}</> : p.offline ? 'Quote unavailable while offline.' : p.quoteHealth === 'loading' ? 'Waiting for the first quote…' : 'Nifty quote unavailable.'}</p>
        {nifty?.price != null && <p className="hero-cap">{quoteBasis(nifty.at, p.markSession)}</p>}
        {!p.offline && p.quoteHealth === 'failed' && <p className="alpha-data-notice" role="status">Quote refresh failed.{nifty?.price != null ? ' Showing the last available quote.' : ' No Nifty quote is available.'}</p>}
        {nifty?.series && nifty.series.length >= 2 && <><Spark vals={nifty.series} w={640} h={96} toneOf={nifty.pct} /><p className="hero-cap">Last {nifty.series.length} sessions</p></>}
        <div className="chips" role="list" tabIndex={0} aria-label="Market quotes">
          {['sensex', 'banknifty', 'vix', 'usdinr', 'gold', 'brent'].map((id) => { const x = p.q.get(id); if (!x) return null; return (
            <span className="chip" role="listitem" key={id}><span>{x.name.replace(' (futures)', '')}</span><Roll value={x.price} dp={id === 'usdinr' || id === 'vix' ? 2 : 0} /><Chg v={x.pct} /><small className="alpha-chip-basis">{x.price != null ? quoteBasis(x.at, x.group === 'India' ? p.markSession : undefined).replace(' · Yahoo Finance', '') : 'Quote unavailable'}</small></span>
          ); })}
        </div>
      </section>
      <SinceVisit price={nifty?.price ?? null} />

      <Desk names={[...p.watch.filter(s => p.bySym.has(s)), ...mv.up.map(r => r.s.sym), ...mv.down.map(r => r.s.sym), ...p.stocks.map(s => s.sym)]}
        summary={p.watch.some(s => p.bySym.has(s)) ? "Compare a company you follow" : "Explore trend, peers and risk"} open={p.open} />

      <section className="rings" aria-label={`${p.edition} brief`}>
        {rings.map((r) => { const i = p.slides.findIndex((s) => s.kind === r.kind); if (i < 0) return null; return (
          <button key={r.kind} type="button" className="ring" data-seen={p.seen || undefined} onClick={() => p.play(i)}>
            <span className="ring-face">{r.kind === 'open' ? <Icon name="play" size={20} /> : <Icon name={({ sectors: 'grid', movers: 'record', yours: 'watch', world: 'markets', news: 'rules' } as Record<string,string>)[r.kind] ?? 'book'} size={20} />}</span>
            <span className="ring-label">{r.label}</span>
          </button>
        ); })}
      </section>

      <section className="card breadth" aria-labelledby="h-breadth">
        <div className="card-head"><h2 id="h-breadth">Market breadth</h2><span className="muted">{b.n ? `${b.n} companies` : ''}</span></div>
        <div className="breadth-nums"><span data-tone="up"><Roll value={b.up} dp={0} /> up</span><span data-tone="down"><Roll value={b.down} dp={0} /> down</span></div>
        <Split up={b.up} flat={b.flat} down={b.down} />
        <p className="muted">{b.n ? breadthBasis : p.offline || p.screenFailed ? 'Breadth unavailable.' : p.stocks.length ? 'No day moves were published.' : 'Loading the published screen…'}</p>
        {b.n > delayedCount && delayedCount > 0 && <p className="muted">Mixed sources; this is not a single-session market close.</p>}
      </section>

      <section aria-labelledby="h-you" className="feed">
        <div className="sec-head"><h2 id="h-you">What changed in My Names</h2>{p.watch.length > 0 && <button type="button" className="link" onClick={() => p.go('watch')}>{p.watch.length} {p.watch.length === 1 ? 'name' : 'names'}</button>}</div>
        {p.watchReady && !p.watch.length && (
          <div className="card onboard">
            <h3>Make this feed yours</h3>
            <p>Follow a few companies. Their big moves, results dates, news and your trips show up here first.</p>
            <div className="pick">{STARTERS.filter((s) => p.bySym.has(s)).map((s) => <button type="button" key={s} onClick={() => p.toggleWatch(s)}><Icon name="plus" size={16} />{s}</button>)}</div>
          </div>
        )}
        {p.watch.length > 0 && !cards.length && <div className="card quiet"><p>{p.stocks.length ? 'No changes surfaced for the names you follow.' : p.screenFailed ? 'The company list is unavailable.' : 'Loading your names…'}</p></div>}
        {cards.map((c, i) => <FeedCard key={cardKey(c)} c={c} {...p} i={i} />)}
      </section>

      <div className="sec-head"><h2>Tools and studies</h2><a className="link" href="/research/">Explore</a></div>

      {sec.length > 0 && (
        <section className="card" aria-labelledby="h-sec">
          <div className="card-head"><h2 id="h-sec">Sector moves</h2><button type="button" className="link" onClick={() => p.go('markets')}>All</button></div>
          <div className="sectors">{sec.map((s) => <div key={s.name} className="sector" style={{ '--heat': heat(s.median) } as CSSProperties}><span>{s.name}</span><Chg v={s.median} /></div>)}</div>
          <p className="muted">Middle (median) move within each sector. {breadthBasis}</p>
        </section>
      )}

      {(mv.up.length > 0 || mv.down.length > 0) && (
        <section className="card" aria-labelledby="h-mv">
          <div className="card-head"><h2 id="h-mv">Biggest moves</h2><span className="muted">₹10,000 cr and larger</span></div><p className="muted">{breadthBasis}</p>
          <div className="movers">
            {[mv.up, mv.down].map((list, k) => <ol key={k}>{list.map((r) => <li key={r.s.sym}><button type="button" onClick={() => p.open(r.s.sym)}><span><b>{r.s.sym}</b><small>{r.s.name}</small><small>{r.live ? quoteBasis(r.t, p.markSession) : closeBasis(r.s.asOf, p.asOf, r.s.priceStale)}</small></span><Chg v={r.pct} solid /></button></li>)}</ol>)}
          </div>
        </section>
      )}

      <section className="card" aria-labelledby="h-news">
        <div className="card-head"><h2 id="h-news">India market news</h2><a className="link" href="/news/">News Desk</a></div>
        {p.leadNews.length > 0 ? <ul className="news">{p.leadNews.slice(0, 6).map((n) => <NewsRow key={n.link} n={n} {...p} />)}</ul>
          : !p.newsFailed && !p.news.length ? <div role="status" aria-label="Loading headlines"><span className="pro-skel pro-skel-line" /><span className="pro-skel pro-skel-line" /><span className="pro-skel pro-skel-line" /></div>
          : <p className="muted">{p.newsFailed ? 'News feed unavailable.' : 'No recent India-market headlines in the feed.'}</p>}
        {p.newsFailed && p.leadNews.length > 0 && <p className="muted">Refresh failed. The headlines above keep their original publication times.</p>}
      </section>
    </>
  );
}
const cardKey = (c: Card) => c.kind === 'trip' ? 't' + c.trip.id : c.kind === 'news' ? 'n' + c.news.link : c.kind + c.sym;
const heat = (v: number) => { const k = Math.max(-1, Math.min(1, v / 3)); return k >= 0 ? `color-mix(in oklab, var(--up) ${Math.round(k * 70)}%, var(--tile))` : `color-mix(in oklab, var(--down) ${Math.round(-k * 70)}%, var(--tile))`; };

function FeedCard({ c, i, ...p }: Ctx & { c: Card; i: number }) {
  const style = { '--i': i } as CSSProperties;
  if (c.kind === 'trip') return (
    <button type="button" className="card fc fc-trip" style={style} onClick={() => p.open(c.trip.sym)}>
      <span className="fc-tag"><Icon name="trips" size={16} />Trip condition met</span>
      <strong>{c.trip.sym} {tripLabel(c.trip)}</strong>
      <span className="fc-big"><Roll value={c.px} prefix="₹" /></span><span className="muted">{p.live.get(c.trip.sym) ? quoteBasis(p.live.get(c.trip.sym)?.t, p.markSession) : closeBasis(p.bySym.get(c.trip.sym)?.asOf, p.asOf, p.bySym.get(c.trip.sym)?.priceStale)}</span>
    </button>
  );
  if (c.kind === 'mover') { const s = p.bySym.get(c.sym)!; return (
    <button type="button" className="card fc" style={style} onClick={() => p.open(c.sym)}>
      <span className="fc-tag">{c.pct > 0 ? 'Big gain' : 'Big fall'} on a name you follow</span>
      <strong>{s.name}</strong>
      <span className="fc-row"><span className="fc-big"><Roll value={quoteOf(s, p.live.get(c.sym)).px} prefix="₹" /></span><Chg v={c.pct} solid /></span><span className="muted">{p.live.get(c.sym) ? quoteBasis(p.live.get(c.sym)?.t, p.markSession) : closeBasis(s.asOf, p.asOf, s.priceStale)}</span>
    </button>
  ); }
  if (c.kind === 'results') return (
    <button type="button" className="card fc" style={style} onClick={() => p.open(c.sym)}>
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

/* ─────────────── Markets ─────────────── */
const GROUPS = ['India', 'Sectors', 'World', 'Commodities', 'Currency', 'Rates', 'Crypto'];
function Markets(p: Ctx) {
  const [view, setView] = useState<'overview' | 'screen'>('overview');
  return (
    <>
      <div className="seg seg-top" role="tablist" aria-label="Markets view">
        <button type="button" role="tab" aria-selected={view === 'overview'} onClick={() => setView('overview')}>Overview</button>
        <button type="button" role="tab" aria-selected={view === 'screen'} onClick={() => setView('screen')}>All {p.stocks.length ? p.stocks.length.toLocaleString('en-IN') : ''} companies</button>
      </div>
      {view === 'overview' ? <MarketsOverview {...p} /> : <Screen {...p} />}
    </>
  );
}

/* The whole tracked universe, sortable and filterable: the old Alpha's screen, in the app. */
type SortKey = 'comp' | 'pct' | 'r1m' | 'mcap' | 'pe' | 'roce';
const SORTS: { k: SortKey; label: string; asc?: boolean }[] = [
  { k: 'comp', label: 'Score' }, { k: 'pct', label: 'Day move' }, { k: 'r1m', label: '1 month' },
  { k: 'mcap', label: 'Market value' }, { k: 'pe', label: 'Lowest P/E', asc: true }, { k: 'roce', label: 'ROCE' },
];
function Screen(p: Ctx) {
  const [sort, setSort] = useState<SortKey>('comp');
  const [sector, setSector] = useState('All');
  const [text, setText] = useState('');
  const [shown, setShown] = useState(40);
  const sectorsList = useMemo(() => ['All', ...[...new Set(p.stocks.map((s) => s.sector).filter((x): x is string => !!x))].sort()], [p.stocks]);
  const rows = useMemo(() => {
    const t = text.trim().toUpperCase();
    const val = (s: Stock): number | null => sort === 'pct' ? quoteOf(s, p.live.get(s.sym)).pct : sort === 'pe' ? (s.pe != null && s.pe > 0 ? s.pe : null) : s[sort as 'comp' | 'r1m' | 'mcap' | 'roce'];
    const asc = SORTS.find((x) => x.k === sort)?.asc;
    return p.stocks
      .filter((s) => (sector === 'All' || s.sector === sector) && (!t || s.sym.includes(t) || s.name.toUpperCase().includes(t)))
      .map((s) => ({ s, v: val(s) }))
      .sort((a, b) => (a.v == null ? 1 : b.v == null ? -1 : asc ? a.v - b.v : b.v - a.v));
  }, [p.stocks, p.live, sort, sector, text]);
  useEffect(() => setShown(40), [sort, sector, text]);
  const show = (v: number | null) => v == null ? '—' : sort === 'pct' || sort === 'r1m' ? fmt.pct(v, 1) : sort === 'mcap' ? fmt.cr(v) : sort === 'roce' ? `${v.toFixed(1)}%` : sort === 'pe' ? v.toFixed(1) : Math.round(v).toString();
  return (
    <>
      <section className="card screen-tools" aria-label="Sort and filter">
        <label className="screen-find"><Icon name="search" size={18} /><input value={text} onChange={(e) => setText(e.currentTarget.value)} placeholder="Filter by name or symbol" aria-label="Filter by name or symbol" /></label>
        <div className="seg seg-sm" role="tablist" aria-label="Sort by">{SORTS.map((x) => <button key={x.k} type="button" role="tab" aria-selected={sort === x.k} onClick={() => setSort(x.k)}>{x.label}</button>)}</div>
        <label className="screen-sector">Sector<select value={sector} onChange={(e) => setSector(e.currentTarget.value)}>{sectorsList.map((x) => <option key={x}>{x}</option>)}</select></label>
        <p className="muted">{rows.length.toLocaleString('en-IN')} companies · score is the daily screen's 0–100 blend of quality, growth, value and trend</p>
      </section>
      <section className="card list" aria-label="Companies">
        {!p.stocks.length && <p className="muted">{p.screenFailed ? 'Company screen unavailable.' : 'Loading companies…'}</p>}
        {rows.slice(0, shown).map(({ s, v }, k) => { const qq = quoteOf(s, p.live.get(s.sym)); return (
          <div className="qrow" key={s.sym}>
            <button type="button" className="qrow-hit" onClick={() => p.open(s.sym)}>
              <span className="rank">{k + 1}</span>
              <span className="qrow-name"><b>{s.sym}</b><small>{s.name}</small><small>{qq.px == null ? 'Price unavailable' : qq.live ? quoteBasis(qq.t, p.markSession) : closeBasis(s.asOf, p.asOf, s.priceStale)}</small></span>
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

function MarketsOverview(p: Ctx) {
  const [g, setG] = useState('India');
  const rows = [...p.q.values()].filter((x) => x.group === g);
  const big = useMemo(() => [...p.stocks].filter((s) => s.mcap != null).sort((a, b) => (b.mcap ?? 0) - (a.mcap ?? 0)).slice(0, 100), [p.stocks]);
  const sec = useMemo(() => sectors(p.stocks, p.live), [p.stocks, p.live]);
  return (
    <>
      <div className="seg" role="tablist" aria-label="Quote groups">
        {GROUPS.map((x) => <button key={x} type="button" role="tab" aria-selected={g === x} onClick={() => setG(x)}>{x}</button>)}
      </div>
      <section className="card list" aria-label={`${g} quotes`}>
        {!rows.some(x => x.price != null) && <p className="muted">{p.offline ? 'Quotes unavailable while offline.' : p.quoteHealth === 'loading' ? 'Waiting for quotes…' : 'No quotes available for this group.'}</p>}
        {rows.map((x) => (
          <div className="qrow" key={x.id}>
            <span className="qrow-name"><b>{x.name}</b><small>{x.price != null ? quoteBasis(x.at, x.group === 'India' ? p.markSession : undefined) : 'Quote unavailable'}</small></span>
            <Spark vals={x.series} w={88} h={30} toneOf={x.pct} />
            <span className="qrow-px"><Roll value={x.price} dp={x.dp > 0 ? x.dp : 2} prefix={x.prefix} /><Chg v={x.pct} /></span>
          </div>
        ))}
      </section>
      <section className="card" aria-labelledby="h-heat">
        <div className="card-head"><h2 id="h-heat">The 100 largest companies</h2><span className="muted">tap one to open it</span></div>
        <div className="heat">
          {big.map((s) => { const qq = quoteOf(s, p.live.get(s.sym)); return (
            <button type="button" key={s.sym} className="tile" style={{ '--heat': heat(qq.pct ?? 0) } as CSSProperties} onClick={() => p.open(s.sym)}>
              <b>{s.sym}</b><span>{fmt.pct(qq.pct, 1)}</span>
            </button>
          ); })}
        </div>
      </section>
      <section className="card" aria-labelledby="h-allsec">
        <div className="card-head"><h2 id="h-allsec">Every sector</h2></div>
        <ul className="bars">{sec.map((s) => <li key={s.name}><span>{s.name}<small>{s.n} companies</small></span><span className="bar"><span data-tone={tone(s.median)} style={{ transform: `scaleX(${Math.min(1, Math.abs(s.median) / 3)})` }} /></span><Chg v={s.median} /></li>)}</ul>
      </section>
    </>
  );
}

/* ─────────────── Watch ─────────────── */
function Watch(p: Ctx & { find: () => void }) {
  return (
    <>
      <WatchList {...p} />
      <button type="button" className="btn btn-ghost wide" onClick={p.find}><Icon name="plus" size={18} />Add a company</button>
    </>
  );
}
function WatchList(p: Ctx & { compact?: boolean }) {
  const rows = p.watch.map((s) => p.bySym.get(s)).filter((s): s is Stock => !!s);
  return (
    <section className={`card list ${p.compact ? 'compact' : ''}`} aria-label="My Names">
      {p.compact && <div className="card-head"><h2>My Names</h2><button type="button" className="link" onClick={() => p.go('watch')}>Edit</button></div>}
      {!rows.length && <p className="muted">{p.compact ? 'Names you follow show here with dated prices.' : 'You do not follow any companies yet. Add one and its price, news and results date follow you around the app.'}</p>}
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
      <div ref={el} className="qrow"
        onPointerDown={(e) => { if (e.pointerType !== 'mouse' && !d.current) d.current = { x: e.clientX, t: performance.now(), dx: 0, on: false }; }}
        onPointerMove={(e) => { const g = d.current; if (!g || !el.current) return; g.dx = Math.min(0, e.clientX - g.x); if (g.dx < -8) { g.on = true; el.current.setAttribute('data-dragging', ''); el.current.style.transform = `translateX(${g.dx}px)`; } }}
        onPointerUp={end} onPointerCancel={end}>
        <button type="button" className="qrow-hit" onClick={() => { if (!el.current?.hasAttribute('data-dragging')) p.open(s.sym); }}>
          <span className="qrow-name"><b>{s.sym}</b><small>{s.name}</small><small>{qq.px == null ? 'Price unavailable' : qq.live ? quoteBasis(qq.t, p.markSession) : closeBasis(s.asOf, p.asOf, s.priceStale)}</small></span>
          <span className="qrow-px"><Roll value={qq.px} /><Chg v={qq.pct} solid /></span>
        </button>
      </div>
    </div>
  );
}

/* ─────────────── Trips ─────────────── */
function Trips(p: Ctx) {
  const tw = p.hub?.tripwire;
  return (
    <>
      <section className="card" aria-labelledby="h-mytrips">
        <div className="card-head"><h2 id="h-mytrips">Your trips</h2><span className="muted">On this device</span></div>
        <p className="muted">{TRIP_LIMIT}</p>
        {!p.trips.length && <p className="muted">A trip is a condition you set on a company: it rises above a price, falls below one, or moves a set % in a day. Open any company and tap “Set a trip”.</p>}
        <ul className="trips">
          {p.trips.map((t) => { const s = p.bySym.get(t.sym); const qq = s ? quoteOf(s, p.live.get(t.sym)) : null; const st = tripState(t, qq?.px ?? null, qq?.pct ?? null); return (
            <li key={t.id} data-hit={st.hit || undefined}>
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
      <section className="card dark" aria-labelledby="h-tw">
        <div className="card-head"><h2 id="h-tw">Tripwire's rules</h2><span className="muted">{tw?.asOf ? `close of ${dateShort(tw.asOf)}` : ''}</span></div>
        {tw ? (
          <>
            <div className="stats">
              <span><b>{tw.fired ?? '—'}<small>/{tw.rules ?? '—'}</small></b>rules fired</span>
              <span><b>{tw.open ?? '—'}</b>paper trades open</span>
              <span><b>{tw.closed ?? '—'}</b>closed</span>
              {tw.gate && <span><b>{tw.gate.passed}<small>/{tw.gate.of}</small></b>market checks passed</span>}
            </div>
            <p className="muted">Tripwire runs written rules on every close and keeps a paper ledger of what they would have done. Nothing here is a trade or advice.</p>
          </>
        ) : <p className="muted">Tripwire could not be reached just now.</p>}
        <a className="btn btn-light" href="https://tripwire.askakshay.com/" target="_blank" rel="noopener">Open Tripwire <Icon name="out" size={16} /></a>
      </section>
    </>
  );
}

/* ─────────────── Rules (Rulebook) ─────────────── */
function Rules(p: Ctx) {
  const rb = p.hub?.rulebook;
  if (!rb) return <section className="card"><p className="muted">The Rulebook could not be reached just now. It will try again on its own.</p></section>;
  return (
    <>
      <section className="card mint" aria-labelledby="h-rb">
        <p className="fc-tag">Rulebook · {rb.asOf ? dateShort(rb.asOf) : ''}</p>
        <h2 id="h-rb" className="big">{rb.headline ?? 'Paper ledger'}</h2>
        <p>Four public screens pick companies by fixed rules; each pick is logged forward on paper, never edited after the fact.</p>
        <div className="screens">{rb.screens.map((s) => <a key={s.id} href={`https://lockedfree.askakshay.com/screens/#${encodeURIComponent(s.id)}`} target="_blank" rel="noopener">{s.label}<Icon name="out" size={14} /></a>)}</div>
      </section>
      <section className="card list" aria-labelledby="h-entries">
        <div className="card-head"><h2 id="h-entries">Latest paper entries</h2></div>
        {rb.items.map((x) => { const s = p.bySym.get(x.sym); const qq = s ? quoteOf(s, p.live.get(x.sym)) : null; return (
          <div className="qrow" key={x.href}>
            <button type="button" className="qrow-hit" onClick={() => (s ? p.open(x.sym) : window.open(x.href, '_blank', 'noopener'))}>
              <span className="qrow-name"><b>{x.sym}</b><small>{x.text} · {dateShort(x.asOf)}</small></span>
              <span className="qrow-px"><Roll value={qq?.px ?? null} /><Chg v={qq?.pct} /></span>
            </button>
          </div>
        ); })}
        <a className="btn btn-ghost wide" href="https://lockedfree.askakshay.com/" target="_blank" rel="noopener">Open the full Rulebook <Icon name="out" size={16} /></a>
      </section>
    </>
  );
}
const dateShort = (iso: string) => new Date(iso.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/* ─────────────── Company sheet ─────────────── */
function StockSheet({ sym, addTrip, ...p }: Ctx & { sym: string; addTrip: (t: Omit<Trip, 'id' | 'made'>) => void }) {
  const s = p.bySym.get(sym);
  const qq = s ? quoteOf(s, p.live.get(sym)) : null;
  const [r, setR] = useState<Range>('1D');
  const [series, setSeries] = useState<Series | null | 'loading'>('loading');
  const [tripOpen, setTripOpen] = useState(false);
  useEffect(() => { let on = true; setSeries('loading'); loadSeries(sym, r).then((x) => on && setSeries(x)); return () => { on = false; }; }, [sym, r]);
  const news = useMemo(() => p.news.filter((n) => p.match(n).includes(sym)).slice(0, 4), [p.news, p.match, sym]);
  const rb = p.hub?.rulebook?.bySym[sym] ?? [];
  if (!s) return <div className="ss"><h2 className="ss-name">{sym}</h2><p className="muted">{p.screenFailed ? 'The company list is unavailable.' : p.stocks.length ? 'This company is not in the current published list.' : 'Loading company details…'}</p></div>;
  const following = p.watch.includes(sym);
  return (
    <div className="ss">
      <p className="ss-kicker">{sym} · {s.sector ?? 'Sector not published'}</p>
      <h2 className="ss-name">{s.name}</h2>
      <Research sym={sym} key={sym} />
      <div className="ss-price"><Roll value={qq?.px} prefix="₹" /><Chg v={qq?.pct} solid /></div>
      <p className="muted">{qq?.px == null ? 'Price unavailable.' : qq.live ? quoteBasis(qq.t, p.markSession) : closeBasis(s.asOf, p.asOf, s.priceStale)}</p>

      <div className="seg seg-sm" role="tablist" aria-label="Chart range">
        {(['1D', '3M', '1Y', '5Y'] as Range[]).map((x) => <button key={x} type="button" role="tab" aria-selected={r === x} onClick={() => setR(x)}>{x}</button>)}
      </div>
      <div className="ss-chart">
        {series === 'loading' ? <div className="skel" style={{ height: 240 }} role="status"><span className="sr">Loading chart…</span></div> : series ? <Chart t={series.t} c={series.c} base={r === '1D' ? series.prev : null} intraday={r === '1D'} label={r === '1D' ? 'Today, 5-minute bars' : `Daily closes, ${r}`} /> : <p className="muted chart-empty">Chart unavailable for this range.</p>}
      </div>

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

/* ─────────────── Stories (the brief) ─────────────── */
const SLIDE_MS = 6500;
function Stories({ slides, start, onClose, open }: { slides: Slide[]; start: number; onClose: () => void; open: (s: string) => void }) {
  const [i, setI] = useState(start);
  const [paused, setPaused] = useState(false);
  const reduce = useMedia('(prefers-reduced-motion: reduce)');
  const press = useRef<{ x: number; y: number; t: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const iRef = useRef(i); iRef.current = i;
  const next = useCallback(() => { if (iRef.current + 1 < slides.length) setI(iRef.current + 1); else onClose(); }, [slides.length, onClose]);
  const prev = () => setI((x) => Math.max(0, x - 1));
  useEffect(() => { box.current?.focus(); document.documentElement.classList.add('hub-locked'); return () => document.documentElement.classList.remove('hub-locked'); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); if (e.key === ' ') { e.preventDefault(); setPaused((v) => !v); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [next, onClose]);
  /* reduced motion: no moving progress bar, the slide waits for a tap */
  const s = slides[i];
  return (
    <div className="story" role="dialog" aria-modal="true" aria-label="Market brief" ref={box} tabIndex={-1} data-paused={paused || undefined}
      onPointerDown={(e) => { press.current = { x: e.clientX, y: e.clientY, t: performance.now() }; setPaused(true); }}
      onPointerUp={(e) => {
        const g = press.current; press.current = null; setPaused(false); if (!g) return;
        if ((e.target as HTMLElement).closest('a,button')) return;
        const dy = e.clientY - g.y, held = performance.now() - g.t;
        if (dy > 90) return onClose();
        if (held > 280) return; // a hold only pauses
        if (e.clientX < window.innerWidth * 0.33) prev(); else next();
      }}
      onPointerCancel={() => { press.current = null; setPaused(false); }}>
      <div className="story-bars">{slides.map((_, k) => <span key={k}><i data-state={k < i ? 'done' : k === i ? 'now' : undefined} key={k === i ? `now-${i}` : k} onAnimationEnd={k === i ? next : undefined} style={reduce && k === i ? { animation: 'none', transform: 'scaleX(1)' } : undefined} /></span>)}</div>
      <button type="button" className="story-x" onClick={onClose} aria-label="Close the brief"><Icon name="close" /></button>
      <div className="story-slide" key={i} aria-live="polite"><SlideView s={s} open={open} /></div>
      <p className="story-hint">Tap right for next · left for back · hold to pause · swipe down to close</p>
    </div>
  );
}
function SlideView({ s, open }: { s: Slide; open: (sym: string) => void }) {
  if (s.kind === 'open') return (
    <>
      <p className="st-kick">{s.title}</p>
      <h2 className="st-h">{s.nifty?.pct == null ? 'The market today' : s.nifty.pct >= 0 ? 'Nifty is up' : 'Nifty is down'}</h2>
      {s.nifty && <div className="st-num"><Roll value={s.nifty.px} /><Chg v={s.nifty.pct} solid /></div>}
      <p className="st-p">{s.up + s.down ? <><b data-tone="up">{s.up}</b> companies rose and <b data-tone="down">{s.down}</b> fell.</> : ''}</p>
      <Split up={s.up} flat={0} down={s.down} />
    </>
  );
  if (s.kind === 'sectors') return (
    <>
      <p className="st-kick">Sectors</p>
      <h2 className="st-h">{s.top[0].name} led, {s.bottom[0].name} lagged</h2>
      <ul className="st-list">{s.top.map((x) => <li key={x.name}><span>{x.name}</span><Chg v={x.median} solid /></li>)}</ul>
      <ul className="st-list">{s.bottom.map((x) => <li key={x.name}><span>{x.name}</span><Chg v={x.median} solid /></li>)}</ul>
    </>
  );
  if (s.kind === 'movers') return (
    <>
      <p className="st-kick">Biggest moves · ₹10,000 cr and larger</p>
      <h2 className="st-h">{s.up[0] ? `${s.up[0].name} gained most` : `${s.down[0].name} fell most`}</h2>
      <ul className="st-list">{[...s.up, ...s.down].map((x) => <li key={x.sym}><button type="button" onClick={() => open(x.sym)}><b>{x.sym}</b><small>{x.name}</small></button><Chg v={x.pct} solid /></li>)}</ul>
    </>
  );
  if (s.kind === 'yours') { const best = [...s.rows].filter((r) => r.pct != null).sort((a, b) => (b.pct as number) - (a.pct as number)); return (
    <>
      <p className="st-kick">Your names</p>
      <h2 className="st-h">{best.length ? `${best[0].sym} is your best today` : 'Your names'}</h2>
      <ul className="st-list">{s.rows.map((x) => <li key={x.sym}><button type="button" onClick={() => open(x.sym)}><b>{x.sym}</b></button><Chg v={x.pct} solid /></li>)}</ul>
    </>
  ); }
  if (s.kind === 'world') return (
    <>
      <p className="st-kick">Around the world</p>
      <h2 className="st-h">What moved overnight</h2>
      <ul className="st-list">{s.rows.map((x) => <li key={x.name}><span>{x.name}</span><span className="st-px">{fmt.px(x.px)}</span><Chg v={x.pct} solid /></li>)}</ul>
    </>
  );
  return (
    <>
      <p className="st-kick">Three stories</p>
      <h2 className="st-h">In the news</h2>
      <ol className="st-news">{s.items.map((n) => <li key={n.link}><a href={n.link} target="_blank" rel="noopener noreferrer"><small>{topicOf(n)} · {n.source}</small>{n.title}</a></li>)}</ol>
    </>
  );
}

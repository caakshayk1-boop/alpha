import { settledBook } from '@askakshay/ui/components/price-list.ts';
import { PriceChoice, PriceList } from '@askakshay/ui/components/PriceList.tsx';
import { PriceMap } from '@askakshay/ui/components/PriceMap.tsx';
import { SmartStack, type StackCard } from '@askakshay/ui/components/SmartStack.tsx';
import { Desk, Research } from '@askakshay/ui/components/Desk.tsx';
import { BookBrief } from '@askakshay/ui/components/PnlBrief.tsx';
import { DetailPanel, ReviewCard } from '@askakshay/ui/components/ReviewCard.tsx';
/* Rulebook, the app (Dec 2026): the same shape as the new Alpha — four tabs, a feed of what needs attention,
   rolling figures, a sheet for each entry — over the Rulebook's paper ledger, baked in at build (data.ts). The only
   live part is the delayed price from this site's /api/quotes, which re-marks each open entry's price move between
   closes, before charges, and says so. Paper only: nothing here is an order or advice. */
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Roll, Icon, Sheet, fmt, useHydrated } from '@askakshay/ui/app-kit/ui';
import { liveMove, track, flag, feed, rs, tone, daysTo, dmy, entryMark, markLabel, sameBasis, markedPortfolio, type RbData, type Entry, type EntryMark, type EntryMarks, type QuoteState, type Card } from './logic.ts';
import { PAPER_QUOTE_REFRESH_MS, quoteChannel, siteQuotes } from '@askakshay/ui/nse-quotes';
import { TABS, MORE, ACTION, type Tab } from './nav.ts';
import { lastVisit, proShell } from '@askakshay/ui/pro/shell';
import PowerChart from '@askakshay/ui/components/PowerChart.tsx';
import PositionSummary, { usePositionLayers, usePositions } from '@askakshay/ui/components/PositionSummary.tsx';
import type { PaperPosition } from '@askakshay/ui/position';
import { priceLoader } from '@askakshay/ui/power-chart';
const pctWords = (v: number) => fmt.pct(v);

function readHash(): { tab: Tab; sym: string | null } {
  const h = new URLSearchParams(location.hash.slice(1));
  const t = h.get('t') as Tab | null; const s = h.get('s');
  return { tab: TABS.some((x) => x.id === t) ? (t as Tab) : 'today', sym: s && /^[A-Z0-9&_.-]{1,20}$/.test(s) ? s : null };
}

/** Match the detailed position table's session, stale-price, and batching rules. */
function useQuotes(syms: string[]) {
  const [state, setState] = useState<QuoteState | null>(null);
  const [checked, setChecked] = useState(false);
  const [offline, setOffline] = useState(false);
  const key = syms.join(',');
  useEffect(() => {
    const connection = () => setOffline(!navigator.onLine);
    connection();
    window.addEventListener('online', connection); window.addEventListener('offline', connection);
    if (!key) return () => { window.removeEventListener('online', connection); window.removeEventListener('offline', connection); };
    let mounted = true;
    const stop = quoteChannel(async () => {
      const rows = await siteQuotes('rulebook', key.split(','));
      if (mounted) setChecked(true);
      return rows;
    }, PAPER_QUOTE_REFRESH_MS, { closePreview: true, stream: () => key.split(',') })(setState);
    return () => { mounted = false; stop(); window.removeEventListener('online', connection); window.removeEventListener('offline', connection); };
  }, [key]);
  return { state: offline ? null : state, checked, offline };
}

export default function RbApp({ d }: { d: RbData }) {
  const [tab, setTab] = useState<Tab>('today');
  const [entry, setEntry] = useState<string | undefined>();
  const [sym, setSym] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [finding, setFinding] = useState(false);
  const pushed = useRef(false);
  // The askakshay Pro shell (19 Dec 2026), as on Tripwire: sliding tab pill, glass header on scroll, cards rising in on each tab.
  // Started after hydration so nothing it adds differs from the server's markup. The home scrolls inside .hub-main.
  useEffect(() => {
    proShell({ tabs: '.tabbar-m', active: ':scope > [aria-current]', main: '.hub-view', cards: '.hub-view > :is(section, .card, div, button)',
      scroller: '.hub-main', theme: true, page: () => document.querySelector('.hub-title')?.textContent });
  }, []);
  useEffect(() => {
    const read = () => { const h = readHash(); setTab(h.tab); setSym(h.sym); };
    read(); window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const go = useCallback((t: Tab) => { setTab(t); history.replaceState(null, '', t === 'today' ? location.pathname : `#t=${t}`); document.querySelector('.hub-main')?.scrollTo({ top: 0 }); }, []);
  const open = useCallback((s: string, id?: string) => { setEntry(id); setSym(s); pushed.current = true; history.pushState(null, '', `#t=${tab}&s=${encodeURIComponent(s)}`); }, [tab]);
  const close = useCallback(() => { setSym(null); if (pushed.current) { pushed.current = false; history.back(); } else history.replaceState(null, '', tab === 'today' ? location.pathname : `#t=${tab}`); }, [tab]);

  const extra = (sym && !d.open.some(e=>e.sym===sym)) ? sym : null;
  const onScreens=tab==='screens';
  const syms = useMemo(() => [...new Set([...d.open.map(e=>e.sym),
    ...(onScreens?d.screens.flatMap(x=>(x.prices??[]).map(r=>r.sym)):[]),...(extra?[extra]:[])])].sort(), [d.open,d.screens,onScreens,extra]);
  const { state, checked, offline } = useQuotes(syms);
  const marks = useMemo<EntryMarks>(() => Object.fromEntries(d.open.map((e) => [e.id, entryMark(e, state, Date.now())])), [d.open, state]);
  const tiles = useMemo(() => [...new Map(d.open.map(e => [e.sym, e])).values()].map(e => {
    const m = marks[e.id];
    const observation = state?.phase === 'auction' && e.markDay && e.markDay < state.markSession;
    const q = m.source === 'delayed' || observation ? state?.quotes.get(e.sym) : null;
    return {sym:e.sym, px:q?.px ?? m.px, day:e.markDay, t:q?.t, pct:q ? q.pct??null : e.closeMove??null};
  }), [d.open, marks, state]);
  const active = TABS.find((t) => t.id === tab)!;
  const p: P = { d, state, entry, marks, open, go, checked, offline };

  return (
    <div className="hub rb" data-desk="rulebook" data-tab={tab}>
      <nav className="hub-rail" aria-label="Rulebook app">
        <a className="hub-mark" href="/"><span aria-hidden="true">R</span>Rulebook</a>
        {TABS.map((t) => (
          <button key={t.id} type="button" className="hub-tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </button>
        ))}
        <a className="hub-go" href={ACTION.href}><Icon name={ACTION.icon} size={18} /><span>{ACTION.title}</span></a>
        <p className="hub-rail-label">More of the Rulebook</p>
        <ul className="hub-more-rail">{MORE.filter(m => m.href !== ACTION.href).slice(0, 8).map((m) => <li key={m.href}><a href={m.href}>{m.label}</a></li>)}<li><button type="button" onClick={() => setMore(true)}>Everything…</button></li></ul>
        <button type="button" className="hub-find-rail" onClick={() => setFinding(true)}><Icon name="search" size={18} /><span>Search the book</span></button>
      </nav>

      <div className="hub-main">
        <header className="hub-top">
          <span className="desk-icon" aria-hidden="true">R</span>
          <div>
            <p className="hub-kicker">A ₹1 crore paper book</p>
            <h1 className="hub-title">{active.title}</h1>
          </div>
          <div className="hub-actions">
            <button type="button" className="hub-find" onClick={() => setFinding(true)} aria-label="Search names in the book"><Icon name="search" /></button>
            <button type="button" className="hub-find pro-theme" data-pro-theme aria-label="Switch between light and dark"><svg className="ico pro-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg><svg className="ico pro-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg></button>
            <button type="button" className="hub-find hub-more-btn" onClick={() => setMore(true)} aria-label="More of the Rulebook"><Icon name="grid" /></button>
          </div>
        </header>
        <div className="pro-statusrow"><a className="pro-status" href="/status/"><i className="pro-dot" aria-hidden="true" /><b>Last ledger close</b><span>{d.asOf ? ` · ${dmy(d.asOf)}` : ' · date unavailable'}</span></a></div>

        <main id="main" tabIndex={-1}>
        <div className="hub-view" key={tab}>
          {tab === 'book' && <PriceMap title="Holdings" rows={tiles} state={state} offline={offline} open={open} />}
          {tab === 'today' && <Today {...p} />}
          {tab === 'book' && <Book {...p} />}
          {tab === 'screens' && <Screens {...p} />}
          {tab === 'record' && <Record {...p} />}
          {tab === 'practice' && <Practice />}
        </div>
        <p className="hub-foot">A public paper record of three written screens: no orders, no money, not advice. Prices are delayed and unofficial. <a href="/method/">How the book works</a> · <a href="/privacy/">Privacy</a></p>
        </main>
        <footer className="app-notice"><aside className="notice site-disclosure" role="note" aria-label="Important disclosure"><p>Rulebook is not investment advice or a research report, and nothing here is a recommendation to buy, sell or hold any security. It does not claim SEBI registration. No real money is placed. Simulated results are not real returns, and a short record cannot show whether a method works.</p></aside></footer>
      </div>

      <aside className="hub-aside" aria-label="Open paper entries">
        <section className="card"><div className="card-head"><h2>Open entries</h2><span className="muted">{d.open.length}</span></div>
          <EntryList {...p} compact /></section>
      </aside>

      <nav className="tabbar-m" data-dock="" aria-label="Rulebook app tabs">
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

type P = { d: RbData; state: QuoteState|null; marks: EntryMarks; entry?: string; open: (s: string, id?: string) => void; go: (t: Tab) => void; checked: boolean; offline: boolean };
const screenName = (d: RbData, id: string) => d.screens.find((s) => s.id === id)?.name ?? id;
function Tag({ d, id }: { d: RbData; id: string }) { return <span className="scr-tag" data-scr={id}>{screenName(d, id)}</span>; }
function Money({ v, signed = true }: { v: number | null | undefined; signed?: boolean }) { return <b className="money" data-tone={tone(v)}>{rs(v, signed)}</b>; }

/* ─────────────── Ledger (today) ─────────────── */
type Visit = { asOf: string | null; equity: number | null; open: number; since: number | null };
// Since your last visit (19 Dec 2026, Pro shell): this device's last view of the published account against tonight's. Read once per
// load, saved only when the page is hidden, never sent anywhere.
function useSinceVisit(d: RbData): StackCard | null {
  const [was, setWas] = useState<Visit | null>(null);
  useEffect(() => {
    const v = lastVisit<Visit>('rb:visit');
    v.note({ asOf: d.asOf, equity: d.account.equity, open: d.open.length, since: d.account.sinceStart });
    if (v.before?.asOf && d.asOf && v.before.asOf < d.asOf) setWas(v.before);
  }, [d]);
  if (!was) return null;
  const moved = d.account.equity != null && was.equity != null ? d.account.equity - was.equity : null;
  return { id: 'visit', title: 'Since your last visit', count: `${was.asOf ? dmy(was.asOf) : ''} to ${d.asOf ? dmy(d.asOf) : ''}`, rows: [
    { key: 'eq', label: 'Paper equity', value: rs(moved, true), tone: tone(moved) },
    { key: 'ret', label: 'Since the record began', value: `${was.since != null ? fmt.pct(was.since) : '–'} to ${d.account.sinceStart != null ? fmt.pct(d.account.sinceStart) : '–'}` },
    { key: 'n', label: 'Open entries', value: `${was.open} to ${d.open.length}` },
  ], source: 'Kept only on this device' };
}

/* The book against the Nifty 500 on one scale (20 Dec 2026): the ledger's own curve solid, the benchmark dashed. */
function LedgerCurve({ pts }: { pts: RbData['curve'] }) {
  const xs = pts.filter((x) => x.ret != null);
  if (xs.length < 2) return null;
  const vals = xs.flatMap((x) => [x.ret!, ...(x.bench != null ? [x.bench] : [])]);
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), span = hi - lo || 1, W = 640, H = 110;
  const at = (i: number, v: number) => `${((i / (xs.length - 1)) * W).toFixed(1)},${(H - 6 - ((v - lo) / span) * (H - 12)).toFixed(1)}`;
  const line = (f: (x: (typeof xs)[number]) => number | null) => xs.map(f).map((v, i) => (v == null ? null : at(i, v))).filter(Boolean).join(' ');
  const zero = (H - 6 - ((0 - lo) / span) * (H - 12)).toFixed(1);
  return (
    <svg className="rb-curve" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="The book's return against the Nifty 500's, close by close">
      <line x1="0" x2={W} y1={zero} y2={zero} className="rb-zero" />
      <polyline points={line((x) => x.bench)} className="rb-bench" />
      <polyline points={line((x) => x.ret)} className="rb-ret" />
    </svg>
  );
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/* The weekly screens use Friday's close and are normally published on the Saturday after it. */
const lastRunOf = (d: RbData) => d.screens.map((s) => s.runDate).filter((x): x is string => !!x).sort().pop() ?? d.asOf;
function nextRun(lastRun: string | null): string | null {
  /* From the latest published run, not the ledger date: a Friday ledger close is already the run that
     published on Saturday, so counting from it named a day that had passed (21 Dec 2026 audit). */
  if (!lastRun) return null;
  /* The latest run published on the first Saturday after its close; the next one publishes a week after that. A run from a
     Thursday close (Friday a holiday, as on 25 Dec 2026) had named its own publish day, 26 Dec, as the next one. */
  const t = new Date(lastRun + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1);
  t.setUTCDate(t.getUTCDate() + ((6 - t.getUTCDay() + 7) % 7) + 7);
  /* Written by hand, not with toLocaleDateString: the server's and the phone's date formats differ, and the page must match. */
  return `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][t.getUTCDay()]} ${t.getUTCDate()} ${MON[t.getUTCMonth()]}`;
}
/* The statement's total line only when shares and cash add up to the book value to the rupee: a sum that does not
   reconcile is never printed as one. */
const reconciles = (d: RbData) => d.account.shares != null && d.account.cash != null && d.account.equity != null && Math.abs(d.account.shares + d.account.cash - d.account.equity) < 1;
/* Practice (20 Dec 2026): the Gate and the Plan as a tab, the visitor's own space, kept on this device. */
function Practice() {
  const links: [string, string, string][] = [
    ['/gate/', 'The Gate', 'Check one paper entry: set a stop, a size and a loss limit before you record it'],
    ['/plan/', 'The Plan', 'Write a monthly plan in six short steps'],
    ['/practice/', 'Practice your own rules', 'How the Gate and the Plan work, and what they never do'],
  ];
  return (
    <>
      <p className="lede">Your own paper practice beside the public book. It stays in this browser and never changes the public record.</p>
      <ul className="rb-practice">{links.map(([href, t, note]) => <li key={href}><a className="card" href={href}><b>{t}</b><small>{note}</small></a></li>)}</ul>
    </>
  );
}

function Today(p: P) {
  const { d } = p;
  const cards = useMemo(() => feed(d, p.marks), [d, p.marks]);
  const visit = useSinceVisit(d);
  const [showAll, setShowAll] = useState(false);
  const warnings = cards.filter((c) => c.kind === 'alert' || c.kind === 'due');
  const activity = cards.filter((c) => c.kind !== 'alert' && c.kind !== 'due');
  const estimate = useMemo(() => markedPortfolio(d, p.marks), [d, p.marks]);
  const settled=settledBook(d.open.map(x=>({mark:x.last,markDay:x.markDay})),p.state);
  const live = estimate.total > 0 && estimate.covered === estimate.total;
  /* What moved the book: rupees since the published close where every entry has a later quote, else that close's own day move. */
  const movers = d.open.flatMap((e) => {
    const m = p.marks[e.id];
    const v = live ? (m?.source === 'delayed' && e.qty != null && e.last != null ? e.qty * (m.px - e.last) : null) : e.closeMove ?? null;
    return v == null || !Number.isFinite(v) ? [] : [{ e, v }];
  }).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 3);
  const due = warnings.length;
  const stack: StackCard[] = [
    { id: 'due', title: 'Due this week', count: due ? `${due} flagged` : 'None flagged', urgent: warnings.some((c) => c.kind === 'alert'),
      rows: warnings.slice(0, 3).map((c) => { const e = d.open.find((x) => c.key.endsWith(x.id)); return { key: c.key, label: c.sym, note: screenName(d, c.screen),
        value: c.flag === 'below-stop' ? 'At or below stop' : c.flag === 'near-stop' ? 'Near stop' : e?.exitBy ? `Out by ${dmy(e.exitBy).replace(/ \d{4}$/, '')}` : 'Limit ends',
        tone: c.kind === 'alert' ? 'down' : undefined, onClick: () => p.open(c.sym, e?.id) }; }),
      empty: 'No stop or time-limit warnings on the prices shown.', source: 'A warning records no exit', action: due > 3 ? { label: `All ${due}`, onClick: () => p.go('book') } : { label: 'Holdings', onClick: () => p.go('book') } },
    { id: 'close', title: `Since the ${d.asOf ? dmy(d.asOf).replace(/ \d{4}$/, '') : 'ledger'} close`, count: live ? `${estimate.covered}/${estimate.total} entries` : undefined,
      lead: p.offline ? 'Offline. Only the published ledger is shown.' : !estimate.total ? 'No open entries to reprice.' : live ? <><b className="money" data-tone={tone(estimate.sinceClose)}>{rs(estimate.sinceClose, true)}</b>On open entries, before charges</> : settled ? 'Market closed. Largest moves at that close:' : p.checked ? `${estimate.covered ? `Quotes for ${estimate.covered} of ${estimate.total}; the total waits for all.` : 'No comparable later quotes available.'} Largest moves at that close:` : 'Checking for later quotes…',
      rows: movers.map(({ e, v }) => ({ key: e.id, label: e.sym, note: screenName(d, e.screen), value: live ? rs(v, true) : fmt.pct(v), tone: tone(v), onClick: () => p.open(e.sym, e.id) })),
      source: live ? `Yahoo Finance, delayed · ${estimate.stamp?.split(' – ').pop()}` : 'Published ledger marks', action: { label: 'Entries', href: '/calls/' } },
    ...(visit ? [visit] : []),
  ];
  if (!due) stack.push(stack.shift()!);
  const [split, setSplit] = useState<string | null>(null);
  const [scr, setScr] = useState<string | null>(null);
  return (
    <>
      <section className="hero card rb-book" aria-label="Paper portfolio and dated statement">
        <header className="rb-stmt-head"><span>Paper portfolio</span><span>{estimate.equity!=null?'Delayed estimate':'Closing statement'}</span></header>
        {/* The same three lines before and after quotes arrive, so nothing below them moves. */}
        <div data-market-total={live || undefined}>
          <Roll className="hero-num rb-num" value={estimate.equity ?? d.account.equity} dp={estimate.equity!=null ? 2 : 0} prefix="₹" />
          <p className="rb-basis">{estimate.equity!=null ? <><Money v={estimate.sinceClose}/> since close · {estimate.covered}/{estimate.total} entries</>
            : p.offline ? 'Offline · published close' : settled ? 'Market closed · published close' : !p.checked ? 'Checking for later quotes…' : estimate.covered ? `Quotes for ${estimate.covered}/${estimate.total} entries · showing the close` : 'Published close · no later quotes'}</p>
        </div>
        <p className="rb-basis rb-filed"><span>Book value at the {d.asOf ? dmy(d.asOf).replace(/ \d{4}$/, '') : 'latest'} close, after charges</span><b hidden={estimate.equity==null}>{rs(d.account.equity)}</b></p>
        <p className="rb-cmp">{d.account.sinceStart != null ? <span><b data-tone={tone(d.account.sinceStart)}>{fmt.pct(d.account.sinceStart)}</b> since the record began</span> : <span>The record has just begun</span>}{d.account.bench != null && <span className="muted">Nifty 500 <b>{fmt.pct(d.account.bench)}</b></span>}</p>
        <LedgerCurve pts={d.curve} />
        <p className="rb-legend"><span data-k="book">The book</span><span data-k="nifty">Nifty 500</span></p>
        <ul className="rb-split" aria-label="Where the book stands. Tap a figure for what is in it.">
          <li><SplitBtn k="shares" at={split} set={setSplit}><span>In shares · {d.open.length} {d.open.length === 1 ? 'holding' : 'holdings'}{d.waiting.length > 0 ? `, ${d.waiting.length} waiting` : ''}</span><b>{rs(d.account.shares)}</b></SplitBtn></li>
          <li><SplitBtn k="cash" at={split} set={setSplit}><span>Cash</span><b>{rs(d.account.cash)}</b></SplitBtn></li>
          {reconciles(d) && <li className="rb-total"><SplitBtn k="value" at={split} set={setSplit}><span>Book value</span><b>{rs(d.account.equity)}</b></SplitBtn></li>}
          <li className="rb-pl"><SplitBtn k="pl" at={split} set={setSplit}><span>Open P&amp;L, after charges</span><Money v={d.account.openNet} /></SplitBtn></li>
        </ul>
        {split && <SplitDetail k={split} {...p} />}
        <details className="rb-how"><summary>How these figures are made</summary>
          <p>The book value is the paper ledger at the {d.asOf ? dmy(d.asOf) : 'latest'} close, after charges, {d.account.exact ? 'reconciled' : 'as filed'}. The curve is its return on the starting capital{d.capital ? ` of ${rs(d.capital)}` : ''}, close by close, beside the Nifty 500.</p>
          {estimate.equity!=null && <p>The estimate above it reprices {estimate.covered} of {estimate.total} entries with delayed Yahoo Finance quotes, {estimate.stamp}. Recorded cash and charges do not change.</p>}
        </details>
      </section>

      {d.review && <ReviewCard review={d.review} id="rb-review" />}

      {d.pnl && <section className="card pnl-brief rb-pnl" aria-label="Smart P&L"><div className="card-head"><h2>Smart P&amp;L</h2></div><BookBrief b={d.pnl} linkLabel="Full P&L, screen by screen" /></section>}

      <SmartStack title="At a glance" cards={stack} ready={p.checked || p.offline} />

      <Desk names={[...warnings.map(c => c.sym), ...d.open.map(o => o.sym), ...d.closed.map(o => o.sym)]}
        summary={warnings.length ? 'Review ' + new Set(warnings.map(c => c.sym)).size + ' flagged companies' : 'Review the paper portfolio'} open={p.open} />

      <section aria-labelledby="h-scr">
        <div className="sec-head"><h2 id="h-scr">Three screens</h2><button type="button" className="link" onClick={() => p.go('screens')}>Compare</button></div>
        <div className="scr-grid">
          <div className="scr-th" aria-hidden="true"><span>Screen</span><span>Open</span><span>Net</span></div>
          {d.screens.map((s) => (
            <button key={s.id} type="button" className="card scr" data-scr={s.id} aria-expanded={scr === s.id} aria-controls="rb-scr-detail" data-open={scr === s.id || undefined} onClick={() => setScr(scr === s.id ? null : s.id)}>
              <span className="scr-name"><i className="scr-dot" data-scr={s.id} aria-hidden="true" />{s.name}</span>
              <b className="scr-n"><Roll value={s.open} dp={0} /><span className="sr"> open</span></b>
              <span className="scr-net"><span className="sr">net after charges </span><Money v={s.net} /></span>
            </button>
          ))}
        </div>
        {scr && <ScreenDetail id={scr} {...p} />}
        {nextRun(lastRunOf(d)) && <p className="muted rb-next">The next weekly screen run normally publishes on {nextRun(lastRunOf(d))}, from Friday's close.</p>}
      </section>



      {activity.length > 0 && <section aria-labelledby="h-activity" className="feed">
        <div className="sec-head"><h2 id="h-activity">Ledger entries</h2></div>
        <ul className="card rb-activity" role="list">{(showAll ? activity : activity.slice(0, 4)).map((c) => <li key={c.key}><FeedCard c={c} d={d} open={p.open} /></li>)}</ul>
        {activity.length > 4 && <button type="button" className="link desk-toggle" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `Show all ${activity.length}`}</button>}
      </section>}

    </>
  );
}
/* The summary, opened in place (28 Dec 2026, owner: "when I click anything from this summary it should show details below
   here itself … same for lockedfree"). Every figure is one the page already holds from the ledger; nothing is fetched. */
function SplitBtn({ k, at, set, children }: { k: string; at: string | null; set: (v: string | null) => void; children: ReactNode }) {
  return <button type="button" className="rb-split-btn" aria-expanded={at === k} aria-controls="rb-split-detail" data-open={at === k || undefined} onClick={() => set(at === k ? null : k)}>{children}<svg className="rb-chev" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>;
}
function SplitDetail({ k, d, open }: P & { k: string }) {
  const byScreen = (f: (e: RbData['open'][number]) => number | null) => d.screens.map((s) => { const xs = d.open.filter((e) => e.screen === s.id); const v = xs.reduce((a, e) => a + (f(e) ?? 0), 0); return { key: s.id, label: s.name, note: `${xs.length} open`, value: rs(v, true), tone: tone(v) as 'up' | 'down' | 'flat' }; });
  if (k === 'shares') {
    const rows = [...d.open].sort((a, b) => (b.invested ?? 0) - (a.invested ?? 0)).map((e) => ({ key: e.id, label: e.sym, note: `${screenName(d, e.screen)} · in ${rs(e.invested)}${e.exitBy ? ` · out by ${dmy(e.exitBy)}` : ''}`, value: rs(e.pnl, true), tone: tone(e.pnl) as 'up' | 'down' | 'flat', onClick: () => open(e.sym, e.id) }));
    return <DetailPanel id="rb-split-detail" title="Holdings" groups={d.screens.map((s) => ({ key: s.id, label: s.name, count: d.open.filter((e) => e.screen === s.id).length }))} rows={rows} limit={10} foot={`Rupees put in at entry; P&L after charges at the ${d.asOf ? dmy(d.asOf) : 'latest'} close.${d.waiting.length ? ` Waiting for the next session: ${d.waiting.map((w) => w.sym).join(', ')}.` : ''}`} />;
  }
  const inUse = d.open.reduce((a, e) => a + (e.invested ?? 0), 0);
  if (k === 'cash') return <DetailPanel id="rb-split-detail" title="Cash" rows={[
    { key: 'cap', label: 'Starting capital', value: rs(d.capital) },
    { key: 'in', label: 'Put into open entries', value: rs(-inUse, true), tone: 'flat' },
    { key: 'booked', label: 'Booked on closed entries, after charges', value: rs(d.account.bookedNet, true), tone: tone(d.account.bookedNet) as 'up' | 'down' | 'flat' },
    { key: 'cash', label: 'Cash', value: rs(d.account.cash) },
  ]} foot={`${d.capital ? Math.round((inUse / d.capital) * 100) : '—'}% of the capital is in open entries. The ledger's cash also nets the charges paid on open entries.`} />;
  if (k === 'value') return <DetailPanel id="rb-split-detail" title="Book value" rows={[
    { key: 'cash', label: 'Cash', value: rs(d.account.cash) },
    { key: 'shares', label: `Shares at the ${d.asOf ? dmy(d.asOf) : 'latest'} close`, value: rs(d.account.shares) },
    { key: 'eq', label: 'Book value', value: rs(d.account.equity) },
    { key: 'since', label: 'Since the record began', value: d.account.sinceStart != null ? fmt.pct(d.account.sinceStart) : '—', tone: tone(d.account.sinceStart) as 'up' | 'down' | 'flat', note: d.account.bench != null ? `Nifty 500 ${fmt.pct(d.account.bench)} over the same days` : undefined },
  ]} />;
  return <DetailPanel id="rb-split-detail" title="Open P&L by screen" rows={byScreen((e) => e.pnl)} foot="After charges, at the latest ledger close. Tap Holdings for each name." />;
}
function ScreenDetail({ id, d, open, go }: P & { id: string }) {
  const s = d.screens.find((x) => x.id === id); if (!s) return null;
  const xs = d.open.filter((e) => e.screen === id);
  const cs = d.closed.filter((c) => c.screen === id);
  const booked = cs.reduce((a, c) => a + c.pnl, 0), won = cs.filter((c) => c.pnl > 0).length;
  const rows = [...xs.map((e) => ({ key: e.id, label: e.sym, note: `Open · in ${rs(e.invested)}${e.exitBy ? ` · out by ${dmy(e.exitBy)}` : ''}`, value: rs(e.pnl, true), tone: tone(e.pnl) as 'up' | 'down' | 'flat', onClick: () => open(e.sym, e.id) })),
    ...cs.map((c, i) => ({ key: `c${i}${c.sym}`, label: c.sym, note: `Closed ${dmy(c.exit)} · ${c.reason}`, value: rs(c.pnl, true), tone: tone(c.pnl) as 'up' | 'down' | 'flat', onClick: () => open(c.sym) }))];
  return (
    <div className="rb-scr-detail">
      <DetailPanel id="rb-scr-detail" title={s.name} groups={[{ key: 'o', label: 'open', count: xs.length }, { key: 'c', label: `closed, ${won} won`, count: cs.length }]} rows={rows} limit={8}
        foot={`Booked ${rs(booked, true)} after charges. Rule: ${s.rule}${s.runDate ? ` Last run ${dmy(s.runDate)}, ${s.listed ?? 0} listed.` : ''}`} />
      <button type="button" className="link" onClick={() => go('screens')}>Compare all three screens</button>
    </div>
  );
}

const KIND_TAG: Record<Card['kind'], string> = { alert: 'Near the stop', due: 'One-month limit', new: 'New entry', closed: 'Closed at this close', waiting: 'Next session' };
function FeedCard({ c, d, open }: { c: Card; d: RbData; open: (s: string, id?: string) => void }) {
  return (
    <button type="button" className={`card fc fc-${c.kind}`} onClick={() => open(c.sym, ['alert','due','new'].includes(c.kind) ? c.key.slice(1) : undefined)}>
      <span className="fc-tag"><Tag d={d} id={c.screen} />{c.flag === 'below-stop' ? 'At or below stop' : KIND_TAG[c.kind]}</span>
      <strong>{c.title}</strong>
      <span className="fc-detail">{c.detail}</span>
    </button>
  );
}

/* ─────────────── Entries ─────────────── */
function EntryList(p: P & { compact?: boolean }) {
  if (!p.d.open.length) return <p className="muted">No open entries at this close.</p>;
  /* In the side list a basis every row shares is said once, above it; a row that differs still names its own. */
  const marks = p.d.open.map((e) => p.marks[e.id] ?? entryMark(e, null, 0));
  const newest = Math.max(...marks.map((m) => m.source === 'delayed' ? m.t : 0));
  const usual = p.compact ? marks.find((m) => newest ? m.source === 'delayed' && m.t === newest : m.source === 'ledger') ?? null : null;
  return <>{usual && <p className="muted pos-basis">{markLabel(usual)}</p>}<ul className="pos">{p.d.open.map((e) => <EntryRow key={e.id} e={e} {...p} usual={usual} />)}</ul></>;
}
function EntryRow({ e, d, marks, open, compact, state, usual }: P & { e: Entry; compact?: boolean; usual?: EntryMark | null }) {
  const mark = marks[e.id] ?? entryMark(e, null, 0);
  const px = mark.px;
  const dayMove=mark.source==='delayed' ? state?.quotes.get(e.sym)?.pct : e.closeMove;
  const m = liveMove(e, px);
  const pos = track(e, px);
  const f = flag(e, px, d.asOf);
  const left = daysTo(d.asOf, e.exitBy);
  const hyd = useHydrated();
  return (
    <li>
      <button type="button" onClick={() => open(e.sym, e.id)} data-flag={f || undefined}>
        <span className="pos-id"><b>{e.sym}</b>{!compact && <Tag d={d} id={e.screen} />}</span>
        <span className="pos-px"><Roll value={px} prefix="₹" /><span className="r-chip" data-tone={tone(m?.pct)}>{fmt.pct(m?.pct)}</span></span>
        {(() => {
          const say = [!sameBasis(mark, usual) && markLabel(mark), dayMove != null && 'Day ' + fmt.pct(dayMove), f === 'below-stop' ? 'At or below stop' : f === 'near-stop' && 'Near stop'].filter(Boolean);
          return say.length > 0 && <small className="pos-left">{say.join(' · ')}</small>;
        })()}
        {!compact && <span className="pos-bar" aria-hidden="true"><i style={hyd ? { transform: `scaleX(${pos ?? 0})` } : undefined} /></span>}
        {!compact && <small className="pos-left">{left != null ? (left > 0 ? `Out by ${dmy(e.exitBy)} · ${left} ${left === 1 ? 'day' : 'days'} left` : 'The one-month limit ends at this close') : ''}</small>}
      </button>
    </li>
  );
}
function Book(p: P) {
  const { d } = p;
  const estimate=markedPortfolio(d,p.marks);
  const flagged = d.open.filter((e) => flag(e, p.marks[e.id]?.px, d.asOf) != null).length;
  return (
    <>
      <section className="card hero" aria-label="Open entries">
        {estimate.openNet!=null && <div data-market-total>
          <div className="hero-head"><span>Estimated open P&amp;L</span><span>{estimate.covered}/{estimate.total}</span></div>
          <Roll className="hero-num rb-num" value={Math.abs(estimate.openNet)} dp={2} prefix={estimate.openNet<0?'−₹':'+₹'} />
          <p className="rb-basis">Delayed · {estimate.stamp} · charges held at close</p>
          {estimate.equity!=null && <p>Paper portfolio · {rs(estimate.equity)}</p>}
        </div>}
        {estimate.covered>0 && estimate.covered<estimate.total && <p className="muted">Delayed quotes for {estimate.covered}/{estimate.total} entries. Total kept at the close.</p>}
        <div className="hero-head"><span>Open entries, after charges</span><span className="muted">{d.open.length}</span></div>
        <Roll className={estimate.openNet!=null?"rb-num":"hero-num rb-num"} value={d.account.openNet == null ? null : Math.abs(d.account.openNet)} dp={0} prefix={(d.account.openNet ?? 0) > 0 ? '+₹' : (d.account.openNet ?? 0) < 0 ? '−₹' : '₹'} />
        <p className="hero-sub">Published ledger close · {dmy(d.asOf)} · after charges{flagged ? ` · ${flagged} need${flagged === 1 ? 's' : ''} attention` : ''}</p>
      </section>
      <section className="card" aria-labelledby="h-ent">
        <div className="card-head"><h2 id="h-ent">Entries</h2><span className="muted">soonest limit first</span></div>
        <p className="muted pos-key">Each bar runs from the stop (left) to the profit target (right). The % is the price move since entry, before charges. Later quotes from Yahoo Finance are delayed and unofficial. The price basis is shown on each row.</p>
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

/** What the page already holds about an open entry, so the summary stands at once and still stands offline. */
const seedOf = (d: RbData) => (e: Entry): PaperPosition[] => (e.entry && e.entryPx != null ? [{ id: e.id, book: 'Rulebook', rule: screenName(d, e.screen), state: 'open', signal: e.entry, entry: { day: e.entry, px: e.entryPx }, stop: e.stop, targets: e.target != null ? [{ px: e.target }] : [], lastDay: e.exitBy, mark: e.last != null && e.markDay ? { px: e.last, day: e.markDay } : null, qty: e.qty, put: e.invested, why: [], href: e.href ?? '/record/' }] : []);
function EntrySheet({ sym, entry, d, marks, state }: P & { sym: string }) {
  const matches = d.open.filter(o => o.sym === sym);
  const [selected, setSelected] = useState(entry);
  const e = matches.find(o => o.id === selected) ?? matches[0];
  const past = d.closed.filter((c) => c.sym === sym);
  const load = useMemo(() => priceLoader(sym), [sym]);
  const quote = state?.quotes.get(sym);
  const seed = useMemo(() => matches.flatMap(seedOf(d)), [d, sym]);
  const pos = usePositions(sym, seed), layers = usePositionLayers(pos.list, e?.id), live = quote?.t != null ? { px: quote.px, t: quote.t } : null;
  const mark = e ? marks[e.id] ?? entryMark(e, null, 0) : null;
  const px = mark?.px ?? null;
  const m = e ? liveMove(e, px) : null;
  const href = e?.href ?? past[0]?.href ?? null;
  return (
    <div className="ss">
      <p className="ss-kicker">{e ? <><Tag d={d} id={e.screen} /> entered {dmy(e.entry)}</> : 'Not in the open book'}</p>
      <h2 className="ss-name">{sym}</h2>
      {(!e || (mark?.source!=='delayed' && state?.quotes.has(sym) && state.markSession!==(e?.markDay??''))) &&
        <PriceList rows={[{sym}]} state={state}/>}
      {matches.length > 1 && <label className="desk-entry">Paper entry <select value={e?.id} onChange={ev => setSelected(ev.target.value)}>
        {matches.map((row, i) => <option key={row.id} value={row.id}>{i + 1} · {screenName(d, row.screen)} · {dmy(row.entry)}</option>)}
      </select></label>}
      <Research sym={sym} key={sym} />
      {e && mark && <><div className="ss-price"><Roll value={px} prefix="₹" /><span className="r-big" data-tone={tone(m?.pct)}>{fmt.pct(m?.pct)}</span></div><p className="rb-basis">{m && <>{fmt.pct(m.pct)} is since entry, before charges<br /></>}{markLabel(mark)}{mark.source === 'delayed' ? ' · Yahoo Finance, unofficial' : ''}</p></>}
      <div className="ss-chart">
        <PowerChart id={sym} name={sym} size="sheet" range="6M" load={load} live={live} levels={layers.levels} levelsLabel={layers.levelsLabel} markers={layers.markers} markersLabel="Fills and exits" defaultLayers={['levels', 'markers']} layersKey="rulebook-chart-layers-v1" styleKey="rulebook-chart-style-v1" />
      </div>
      <PositionSummary state={pos} live={live} focus={e?.id} books={['Rulebook']} noLink />
      {e && (
        <div className="ss-grid">
          <Fact k={`Ledger mark, after charges · ${e.markDay ? dmy(e.markDay) : 'date unavailable'}${e.pct != null ? ` · ${fmt.pct(e.pct)}` : ''}`} v={rs(e.pnl, true)} tone={tone(e.pnl)} /><Fact k="Price move since entry, before charges" v={m ? rs(m.rs, true) : '—'} tone={tone(m?.rs)} />
        </div>
      )}
      {pos.failed && past.length > 0 && <section className="ss-sec"><h3>Earlier results for {sym}</h3><ul className="closed">{past.map((c, i) => <li key={i}><span>{dmy(c.exit)} · {c.reason}</span><Money v={c.pnl} /></li>)}</ul></section>}
      {href && <section className="ss-sec"><h3>The full story</h3><ul className="ss-links"><li><a href={href}>The entry's page: rule, fills and charges<Icon name="out" size={14} /></a></li></ul></section>}
    </div>
  );
}
function Fact({ k, v, tone: t }: { k: string; v: string; tone?: string }) { return <div className="fact"><span>{k}</span><b data-tone={t}>{v}</b></div>; }

/* ─────────────── Screens ─────────────── */
function Screens(p: P) {
  const [close,setClose]=useState(false);
  return (
    <>
      {p.d.review && <ReviewCard review={p.d.review} id="rb-review-screens" />}
      <p className="lede">Four written screens run every week. Each one names its stocks, the book enters them at the next session, and a fixed exit rule ends every entry at the first of its stop, its target, the screen dropping it where the rule says so, or one month.</p>
      <a className="link" href="/screens/">Every screen in full</a>
      <PriceChoice close={close} change={setClose}/>
      {p.d.screens.map((s) => (
        <section key={s.id} className="card rule" aria-labelledby={`h-${s.id}`}>
          <div className="card-head"><h2 id={`h-${s.id}`}><span className="scr-dot" data-scr={s.id} aria-hidden="true" />{s.name}</h2><Money v={s.net} /></div>
          <PriceList rows={s.prices??[]} state={p.state} close={close}/>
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
  const curve = useMemo(() => { const pts = d.curve.filter((x) => x.ret != null); return { full: { t: pts.map((x) => Date.parse(x.d + 'T10:00:00Z') / 1000), c: pts.map((x) => x.ret as number) } }; }, [d.curve]);
  return (
    <>
      <section className="card hero" aria-label="The record">
        <div className="hero-head"><span>Return since the start, after charges</span><b data-tone={tone(d.account.sinceStart)}>{fmt.pct(d.account.sinceStart)}</b></div>
        <div className="ss-chart">{curve.full.t.length > 1 ? <PowerChart name="Return on starting capital" unit="value" size="sheet" data={curve} format={pctWords} axis={(v) => `${v.toFixed(Math.abs(v) >= 10 || v === 0 ? 0 : 1).replace('-', '−')}%`} seriesLabel="Return on starting capital" /> : <p className="muted chart-empty">The curve starts with the second close.</p>}</div>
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

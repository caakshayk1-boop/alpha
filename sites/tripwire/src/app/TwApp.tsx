import { settledBook } from '@askakshay/ui/components/price-list.ts';
import { PriceChoice, PriceList } from '@askakshay/ui/components/PriceList.tsx';
import { markTotal } from '../lib/portfolio.ts';
import { PriceMap } from '@askakshay/ui/components/PriceMap.tsx';
import { SmartStack, type StackCard } from '@askakshay/ui/components/SmartStack.tsx';
import { DetailPanel, ReviewCard, type DetailGroup, type DetailRow } from '@askakshay/ui/components/ReviewCard.tsx';
import { Desk, Research } from '@askakshay/ui/components/Desk.tsx';
/* Tripwire, the app (Dec 2026): the same shape as the new Alpha — four tabs, a feed that ranks what needs a look,
   rolling figures, sheets for each name — over Tripwire's own nightly ledger. The ledger's figures are baked in at
   build (data.ts); the read-only gate and quote feeds add separately dated context, not new ledger results. Paper only: nothing here is an order or advice. */
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Roll, Icon, Sheet, fmt, useMedia } from '@askakshay/ui/app-kit/ui';
import { liveR, near, bookLive, feed, fmtR, toneR, type TwData, type OpenPos, type Tick, type Card } from './logic.ts';
import { jsonQuote, PAPER_QUOTE_REFRESH_MS, quoteChannel, quoteStamp } from '@askakshay/ui/nse-quotes';
import { parseDay, positionTick, quoteBatches, recordCsv, recordsFor, sourceFreshness } from './freshness.ts';
import { TABS, MORE, ACTION, type Tab } from './nav.ts';
import { lastVisit, proShell } from '@askakshay/ui/pro/shell';
import PowerChart from '@askakshay/ui/components/PowerChart.tsx';
import PositionSummary, { usePositionLayers, usePositions } from '@askakshay/ui/components/PositionSummary.tsx';
import type { PaperPosition } from '@askakshay/ui/position';
import { priceLoader } from '@askakshay/ui/power-chart';

const ENG_NAME: Record<string, string> = { ST: 'Short-Term', MOM: 'Momentum', QLT: 'Quality', LVT: 'Low volatility' };
const longDate = (d: string | null) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—');
const stamp = (value: string | null | undefined) => value && Number.isFinite(Date.parse(value)) ? quoteStamp(Date.parse(value) / 1000) : null;
const closeBasis = (day: string | null) => day ? `Published close · ${longDate(day)}` : 'No dated published close';
const tickBasis = (t: Tick, phase?: string) => t.t == null ? 'Delayed quote · time unavailable' : `${phase === 'closed' ? 'Delayed last trade' : 'Delayed quote'} · ${quoteStamp(t.t)}`;

function readHash(): { tab: Tab; sym: string | null } {
  const h = new URLSearchParams(location.hash.slice(1));
  const t = h.get('t') as Tab | null; const s = h.get('s');
  return { tab: TABS.some((x) => x.id === t) ? (t as Tab) : 'today', sym: s && /^[A-Z0-9&_.-]{1,20}$/.test(s) ? s : null };
}

type QuoteState = { markSession:string; checkedAt?: number; received?: number; quotes: Map<string, Tick>; phase: string };
type Check = 'snapshot' | 'checking' | 'ok' | 'failed';

/** Shared market clock rejects old-session, outside-market and future prints. Batches respect the Worker limit. */
function useTicks(syms: string[]) {
  const [state, setState] = useState<QuoteState | null>(null);
  const [check, setCheck] = useState<Check>('snapshot');
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const key = syms.join(',');
  useEffect(() => {
    let stopped = false;
    setCheck('checking');
    const batches = quoteBatches(key ? key.split(',') : []);
    const unsubscribe = quoteChannel(async () => {
      const parts = await Promise.all(batches.map((batch, i) => jsonQuote(`/api/tick?s=${encodeURIComponent(batch.join(','))}&i=${i === 0 ? 1 : 0}&compact=1`)));
      const rows: [string, [number, number | null, number]][] = [];
      const successful = parts.filter((part) => part?.ok === true);
      for (const part of successful) {
        const names = Object.entries(part.quotes ?? {});
        if (part.pulse?.NIFTY) names.push(['$NIFTY', part.pulse.NIFTY]);
        for (const [sym, v] of names) {
          const q = v as { px?: number; prev?: number; pt?: number } | null;
          if (typeof q?.px === 'number' && typeof q.pt === 'number') rows.push([sym, [q.px, q.prev ?? null, q.pt]]);
        }
      }
      if (!stopped) {
        setCheck(successful.length !== parts.length ? 'failed' : 'ok');
        const latest = successful.map((part) => part.fetched_at).filter((v): v is string => typeof v === 'string' && Number.isFinite(Date.parse(v))).sort().at(-1);
        if (latest) setCheckedAt((prior) => !prior || latest > prior ? latest : prior);
      }
      return rows;
    }, PAPER_QUOTE_REFRESH_MS, { closePreview: true, stream: () => (key ? key.split(',') : []) })((next: QuoteState) => { if (!stopped) setState(next); });
    return () => { stopped = true; unsubscribe(); };
  }, [key]);
  return { state, check, checkedAt };
}

function usePublished(d: TwData) {
  /* 21 Dec 2026: the swing gate left Today (it never switches Tripwire's rules); only the ledger's freshness is read here. */
  const [value, setValue] = useState<{ ledger: string | null; ledgerCheck: Check }>({ ledger: null, ledgerCheck: 'checking' });
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort('timeout'), 12000);
    let mounted = true;
    async function read(url: string) {
      try {
        const r = await fetch(url, { headers: { accept: 'application/json' }, signal: controller.signal });
        return r.ok ? await r.json() : null;
      } catch { return null; }
    }
    read('/api/ledger?view=summary').then((raw) => {
      if (!mounted) return;
      const day = raw?.ok === true ? parseDay(raw.asOf) : null;
      setValue((v) => ({ ...v, ledger: day, ledgerCheck: day && (!d.asOf || day >= d.asOf) ? 'ok' : 'failed' }));
    });
    return () => { mounted = false; window.clearTimeout(timeout); controller.abort(); };
  }, [d]);
  return value;
}

function useConnection() {
  const [status, setStatus] = useState<{ now: number | null; offline: boolean }>({ now: null, offline: false });
  useEffect(() => {
    const update = () => setStatus({ now: Date.now(), offline: !navigator.onLine });
    update();
    const timer = window.setInterval(update, 30_000);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.clearInterval(timer); window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  return status;
}

export default function TwApp({ d }: { d: TwData }) {
  const [tab, setTab] = useState<Tab>('today');
  const [entry, setEntry] = useState<string | undefined>();
  const [sym, setSym] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [finding, setFinding] = useState(false);
  const pushed = useRef(false);
  // The askakshay Pro shell (19 Dec 2026): sliding tab pill, glass header on scroll, cards rising in on each tab, the run counts
  // counting up once. Started after hydration, so nothing it adds can differ from the server's markup. The home scrolls in .hub-main.
  useEffect(() => {
    proShell({ tabs: '.tabbar-m', active: ':scope > [aria-current]', main: '.hub-view', cards: '.hub-view > :is(section, .card, div, button)',
      figures: '.tw-run-counts b', scroller: '.hub-main', theme: true, page: () => document.querySelector('.hub-title')?.textContent });
  }, []);
  useEffect(() => {
    const read = () => { const h = readHash(); setTab(h.tab); setSym(h.sym); };
    read(); window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const go = useCallback((t: Tab) => { setTab(t); history.replaceState(null, '', t === 'today' ? location.pathname : `#t=${t}`); document.querySelector('.hub-main')?.scrollTo({ top: 0 }); }, []);
  const open = useCallback((s: string, id?: string) => { setEntry(id); setSym(s); pushed.current = true; history.pushState(null, '', `#t=${tab}&s=${encodeURIComponent(s)}`); }, [tab]);
  const close = useCallback(() => { setSym(null); if (pushed.current) { pushed.current = false; history.back(); } else history.replaceState(null, '', tab === 'today' ? location.pathname : `#t=${tab}`); }, [tab]);

  const extra=sym && !d.open.some(x=>x.sym===sym)?sym:null;
  const onRules=tab==='rules';
  const syms=useMemo(()=>[...new Set([...d.open.map(p=>p.sym),...(onRules?(d.prices??[]).map(x=>x.sym):[]),
    ...(extra?[extra]:[])])].sort(),[d.open,d.prices,extra,onRules]);
  const { state, check, checkedAt } = useTicks(syms);
  const { now, offline } = useConnection();
  const published = usePublished(d);
  const phase = state?.phase;
  const ticks = useMemo(() => offline || phase === 'auction' ? {} : Object.fromEntries(state?.quotes ?? []), [state, offline, phase]);
  const active = TABS.find((t) => t.id === tab)!;
  const p = { d, entry, ticks, open, go, phase, state:offline?null:state };
  const tiles = useMemo(() => [...new Map(d.open.map(x => [x.sym, x])).values()].map(x => {
    // Auction observations can appear in the quote panel, never in the paper result.
    const q = positionTick(x, !offline && phase === 'auction' ? state?.quotes.get(x.sym) : ticks[x.sym]);
    return {sym:x.sym, px:q?.px ?? x.mark, day:x.markDay, t:q?.t,
      pct:q ? (q.prev && q.prev>0 ? (q.px/q.prev-1)*100 : null) : x.closeMove??null};
  }), [d.open, ticks, offline, phase, state]);
  const prices = <PriceMap title="Open positions" rows={tiles} state={state} offline={offline} open={open} />;


  return (
    <div className="hub tw" data-desk="tripwire" data-tab={tab}>
      <nav className="hub-rail" aria-label="Tripwire app">
        <a className="hub-mark" href="/"><span aria-hidden="true">T</span>Tripwire</a>
        {TABS.map((t) => (
          <button key={t.id} type="button" className="hub-tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </button>
        ))}
        <a className="hub-go" href={ACTION.href}><Icon name={ACTION.icon} size={18} /><span>{ACTION.title}</span></a>
        <p className="hub-rail-label">More of Tripwire</p>
        <ul className="hub-more-rail">{MORE.filter(m => m.href !== ACTION.href).slice(0, 8).map((m) => <li key={m.href}><a href={m.href}>{m.label}</a></li>)}<li><button type="button" onClick={() => setMore(true)}>Everything…</button></li></ul>
        <button type="button" className="hub-find-rail" onClick={() => setFinding(true)}><Icon name="search" size={18} /><span>Search the record</span></button>
      </nav>

      <main className="hub-main" id="main" tabIndex={-1}>
        <header className="hub-top">
          <span className="desk-icon" aria-hidden="true">T</span>
          <div>
            <p className="hub-kicker">Nightly record</p>
            <h1 className="hub-title">{tab === 'today' ? 'Tripwire' : active.title}</h1>
          </div>
          <div className="hub-actions">
            <button type="button" className="hub-find" onClick={() => setFinding(true)} aria-label="Search names in the record"><Icon name="search" /></button>
            <button type="button" className="hub-find pro-theme" data-pro-theme aria-label="Switch between light and dark"><svg className="ico pro-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg><svg className="ico pro-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg></button>
            <button type="button" className="hub-find hub-more-btn" onClick={() => setMore(true)} aria-label="More of Tripwire"><Icon name="grid" /></button>
          </div>
        </header>
        <div className="pro-statusrow"><a className="pro-status" href="/status/"><i className="pro-dot" aria-hidden="true" /><b>Rules ran</b><span>{d.asOf ? ` · ${longDate(d.asOf)} close` : ' · no night yet'}</span></a></div>

        <div className="hub-view" key={tab}>
          {offline && <p className="hub-note" role="status">Offline. Showing the saved paper snapshot only.</p>}
          {tab === 'book' && prices}
          {tab === 'today' && <Today {...p} now={now} quoteCheck={check} checkedAt={checkedAt} published={published} />}
          {tab === 'book' && <Book {...p} />}
          {tab === 'record' && <Record {...p} />}
          {tab === 'rules' && <Rules {...p} />}
          {tab === 'you' && <You {...p} />}
        </div>
        <p className="hub-foot">A paper record of two written rules: no orders, no money, not advice. Prices are delayed and unofficial. <a href="/method/">How the record is kept</a> · <a href="/privacy/">Privacy</a></p>
      </main>

      <aside className="hub-aside" aria-label="Open paper positions preview">
        <section className="card"><div className="card-head"><h2>Open book</h2><span className="muted">{d.open.length} positions</span></div>
          <PosList {...p} compact limit={8} /><button className="link tw-link-button" type="button" onClick={() => go('book')}>View all open positions</button></section>
      </aside>

      <nav className="tabbar-m" data-dock="" aria-label="Tripwire app tabs">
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

type P = { d: TwData; state:QuoteState|null; ticks: Record<string, Tick>; entry?: string; open: (s: string, id?: string) => void; go: (t: Tab) => void; phase?: string };

function R({ r, big = false }: { r: number | null | undefined; big?: boolean }) {
  return <span className={big ? 'r-big' : 'r-chip'} data-tone={toneR(r)}>{fmtR(r)}</span>;
}

/* ─────────────── Today ─────────────── */
type Visit = { asOf: string | null; open: number; closes: number; r: number | null };
// Since your last visit (19 Dec 2026, Pro shell): what this device saw on its last visit against tonight's book. Read once
// per load and saved only when the page is hidden, so it stays on the device and a refresh never counts as a visit.
function useSinceVisit(d: TwData): StackCard | null {
  const [was, setWas] = useState<Visit | null>(null);
  useEffect(() => {
    const v = lastVisit<Visit>('tw:visit');
    v.note({ asOf: d.asOf, open: d.open.length, closes: d.book.closes, r: d.book.totalR ?? null });
    if (v.before?.asOf && d.asOf && v.before.asOf < d.asOf) setWas(v.before);
  }, [d]);
  if (!was) return null;
  const dr = d.book.totalR != null && was.r != null ? d.book.totalR - was.r : null;
  const closed = d.book.closes - was.closes;
  return { id: 'visit', title: 'Since your last visit', count: `${longDate(was.asOf)} to ${longDate(d.asOf)}`, rows: [
    { key: 'r', label: 'Closed result', value: dr == null ? 'No change' : fmtR(dr), tone: toneR(dr) },
    { key: 'c', label: 'New closes', value: closed > 0 ? '+' + closed : String(closed) },
    { key: 'o', label: 'Open positions', value: `${was.open} to ${d.open.length}` },
  ], source: 'Kept only on this device' };
}

/* The night in one line (20 Dec 2026): what the three rules did at this close, as counts on a wire, read left to right. */
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/* 28 Dec 2026 (owner: "not gelling up"): a pick is bought at the NEXT open, so tonight it is "picked", not "entered"; and what
   falls due is said as what it is — a pick waiting for an open, or a position reaching its time limit at a close. */
function nightLine(c: { closed: number; taken: number; entries: number; timeExits: number }, next: string | null): string {
  const parts: string[] = [];
  if (c.closed) parts.push(`${plural(c.closed, 'trade', 'trades')} closed`);
  if (c.taken) parts.push(`${plural(c.taken, 'name was', 'names were')} picked for the ${next ?? 'next'} open`);
  if (c.entries) parts.push(`${plural(c.entries, 'earlier pick waits', 'earlier picks wait')} for that open`);
  if (c.timeExits) parts.push(`${plural(c.timeExits, 'position reaches its', 'positions reach their')} time limit at the ${next ?? 'next'} close`);
  if (!parts.length) return 'A quiet night: no entries and no closes.';
  const t = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1) : parts[0];
  return t.charAt(0).toUpperCase() + t.slice(1) + '.';
}
/* The next close (21 Dec 2026): NSE's cash market closes at 15:30 IST (10:00 UTC) on the next session the ledger names.
   Before it, a countdown; after it, a plain statement that its run is not in this snapshot yet. Nothing before hydration,
   so the server's markup and the phone's agree. */
function NextClose({ next, now }: { next: string | null; now: number | null }) {
  if (!next || now == null) return null;
  const at = Date.parse(next + 'T10:00:00Z');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const t = new Date(at); const day = `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][t.getUTCDay()]} ${t.getUTCDate()} ${MON[t.getUTCMonth()]}`;
  const left = at - now;
  if (left <= 0) return <p className="tw-next" data-state="passed"><span>Next run</span><b>The {day} close has passed; its run is not in this record yet</b></p>;
  const h = Math.floor(left / 3_600_000), m = Math.floor((left % 3_600_000) / 60_000);
  return <p className="tw-next"><span>Next close</span><b>{day}, 15:30 IST</b><time dateTime={new Date(at).toISOString()}>in {h ? `${h}h ` : ''}{m}m</time></p>;
}
/* The spread of closed results, counted into eight R bands, so the record's shape shows beside its total. */
const BANDS = [-Infinity, -1, -0.5, 0, 0.5, 1, 1.5, 2, Infinity];
function Spread({ rs }: { rs: number[] }) {
  const n = BANDS.slice(0, -1).map((lo, i) => rs.filter((r) => r >= lo && r < BANDS[i + 1]).length);
  const max = Math.max(1, ...n);
  return (
    <svg className="tw-spread" viewBox="0 0 80 64" preserveAspectRatio="none" role="img" aria-label={`Closed results by R band, from below −1R to above 2R: ${n.join(', ')}`}>
      {n.map((v, i) => { const h = Math.max(4, (v / max) * 64); return <rect key={i} x={i * 10 + 1} y={64 - h} width="8" height={h} rx="1" data-tone={i < 3 ? 'down' : 'up'} />; })}
    </svg>
  );
}

function Today(p: P & { now: number | null; checkedAt: string | null; quoteCheck: Check; published: ReturnType<typeof usePublished> }) {
  const { d, published } = p;
  const count = (id: string) => d.queue.find((g) => g.id === id)?.items.length ?? 0;
  const [showAll, setShowAll] = useState(false);
  const cards = useMemo(() => feed(d, p.ticks), [d, p.ticks]);
  const altered = published.ledger && d.asOf && published.ledger > d.asOf;
  const quoteCount = d.open.filter((row) => positionTick(row, p.ticks[row.sym])).length;
  const visit = useSinceVisit(d);
  /* Tonight's stack: what sits nearest a line, and what moved in R since the recorded close. Paper observations, never an exit. */
  const rowsR = d.open.map((x) => { const t = positionTick(x, p.ticks[x.sym]); const r = liveR(x, t?.px) ?? x.r; return { x, t, r, moved: t && r != null && x.r != null ? r - x.r : null }; });
  const watch = rowsR.filter((y) => near(y.r, y.x)).sort((a, b) => (near(a.r, a.x) === 'stop' ? 0 : 1) - (near(b.r, b.x) === 'stop' ? 0 : 1) || Math.abs(b.r ?? 0) - Math.abs(a.r ?? 0));
  const allLive = rowsR.length > 0 && rowsR.every((y) => y.moved != null);
  const swing = allLive ? [...rowsR].sort((a, b) => Math.abs(b.moved!) - Math.abs(a.moved!)) : [...rowsR].filter((y) => y.r != null).sort((a, b) => Math.abs(b.r!) - Math.abs(a.r!));
  const newest = Math.max(0, ...rowsR.map((y) => y.t?.t ?? 0));
  const basis = allLive && newest ? `Yahoo Finance, ${p.phase === 'closed' ? 'last trades' : 'delayed'} · ${quoteStamp(newest)}` : `Published marks · ${longDate(d.asOf)} close`;
  const soon = [...d.open].filter((x) => x.left != null).sort((a, b) => a.left! - b.left!);
  const stack: StackCard[] = [
    { id: 'near', title: 'Near a line', count: watch.length ? `${watch.length} of ${d.open.length}` : 'None', urgent: watch.some((y) => near(y.r, y.x) === 'stop'),
      rows: watch.slice(0, 3).map(({ x, r }) => ({ key: x.id, label: x.sym, note: near(r, x) === 'stop' ? 'Near its stop' : 'Near its first target', value: fmtR(r), tone: toneR(r), onClick: () => p.open(x.sym, x.id) })),
      empty: 'No open position is within a quarter R of its stop or first target.', source: basis, action: { label: 'Book', onClick: () => p.go('book') } },
    { id: 'swing', title: allLive ? 'Moved most since the close' : 'Furthest from entry', count: `${d.open.length} open`,
      rows: swing.slice(0, 3).map(({ x, r, moved }) => ({ key: x.id, label: x.sym, note: `${x.engine} · now ${fmtR(r)}`, value: fmtR(allLive ? Math.round(moved! * 100) / 100 : r), tone: toneR(allLive ? moved : r), onClick: () => p.open(x.sym, x.id) })),
      empty: 'The book is empty tonight.', source: basis, action: { label: 'Book', onClick: () => p.go('book') } },
    { id: 'time', title: 'Next time stops', rows: soon.slice(0, 3).map((x) => ({ key: x.id, label: x.sym, note: `${x.engine} · ${x.horizon}-session limit`, value: x.left! > 0 ? `${x.left} left` : 'Next close', onClick: () => p.open(x.sym, x.id) })),
      empty: 'No position has a time stop ahead.', source: `Sessions after the ${longDate(d.asOf)} close`, action: { label: 'Rules', onClick: () => p.go('rules') } },
    ...(visit ? [visit] : []),
  ];
  if (!watch.length) stack.push(stack.shift()!);
  const dueItems = d.queue.find((g) => g.id === 'due')?.items ?? [];
  const timeExits = dueItems.filter((it) => /time exit/.test(it.detail)).length;
  const c = { skipped: count('skipped'), taken: count('taken'), closed: count('closed'), due: count('due'), timeExits, entries: dueItems.length - timeExits };
  const [runOpen, setRunOpen] = useState<string | null>(null);
  /* Dates written by hand, not with toLocaleDateString: the server's and the phone's formats differ, and the page must match. */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dm = (iso: string) => { const t = new Date(iso + 'T00:00:00Z'); return `${t.getUTCDate()} ${MON[t.getUTCMonth()]}`; };
  const nextShort = d.nextDay ? dm(d.nextDay) : null;
  const night = d.asOf ? `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d.asOf + 'T00:00:00Z').getUTCDay()]} ${dm(d.asOf)}` : null;
  return (
    <>
      <section className="card tw-night" aria-labelledby="h-run">
        <p className="tw-night-head"><span>{night ? `Latest rule run · ${night} close` : 'No recorded rule run'}</span><b><i aria-hidden="true" />Rules ran</b></p>
        <h2 id="h-run" className="tw-night-line">{nightLine(c, nextShort)}</h2>
        <ol className="tw-wire tw-run-counts" aria-label="What the recorded rules changed at this close. Tap a line for its names.">
          {([['skipped', c.skipped, 'skipped'], ['taken', c.taken, 'picked'], ['closed', c.closed, 'closed'], ['due', c.due, 'due next'], ['open', d.open.length, 'open']] as const).map(([k, v, label]) => (
            <li key={k} data-k={k} data-open={runOpen === k || undefined}>
              <button type="button" className="tw-run-btn" aria-expanded={runOpen === k} aria-controls={`run-${k}`} onClick={() => setRunOpen(runOpen === k ? null : k)}>
                <i aria-hidden="true" /><b>{v}</b><span>{label}</span><svg className="tw-bar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width={Math.max(1.5, (v / Math.max(1, c.skipped, c.taken, c.closed, c.due, d.open.length)) * 100).toFixed(1)} height="6" /></svg>
                <svg className="tw-run-chev" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              {runOpen === k && <RunDetail k={k} {...p} now={p.now} />}
            </li>
          ))}
        </ol>
        <NextClose next={d.nextDay} now={p.now} />
        <p className="muted tw-night-note">{sourceFreshness(d.asOf, p.now, published.ledger)}{altered ? ` · Main ledger now records ${longDate(published.ledger)}; this page’s figures still use ${longDate(d.asOf)}.` : published.ledgerCheck === 'failed' ? ' · Could not verify a newer publish.' : ''}{stamp(d.ledgerUpdated) ? ` · Ledger file updated ${stamp(d.ledgerUpdated)}.` : ''}</p>
      </section>

      {d.review && <ReviewCard review={d.review} id="tw-review" />}
      <OpenValue {...p} />
      <SmartStack title="At a glance" cards={stack} ready={p.quoteCheck === 'ok' || p.quoteCheck === 'failed'} />
      <p className="muted tw-fine">{p.phase === 'auction' ? 'Closing auction: published close marks until a later delayed print is verified.' : p.quoteCheck === 'failed' ? 'Some delayed quotes could not be checked; dated published closes are used.' : settledBook(d.open,p.state)?'All open positions are priced at the latest published close.' : `${quoteCount} of ${d.open.length} positions show a later delayed mark.`}{stamp(p.checkedAt) ? ` Quotes checked ${stamp(p.checkedAt)}.` : ''}</p>
      <section className="card tw-rec" aria-labelledby="h-results">
        <div className="tw-rec-main">
          <h2 id="h-results" className="tw-label">Closed record</h2>
          <div className="tw-hero-num" data-tone={toneR(d.book.totalR)}>{(d.book.totalR ?? 0) > 0 && <span className="hero-sign">+</span>}<Roll className="hero-num" value={d.book.totalR} dp={2} /><span className="hero-unit">R</span></div>
          <p className="tw-rec-facts"><span><b>{d.book.closes}</b> closes</span>{d.book.winRate != null && <span><b>{Math.round(d.book.winRate)}%</b> wins</span>}{d.book.expectancy != null && <span><b>{fmtR(d.book.expectancy)}</b> avg</span>}</p>
        </div>
        <Spread rs={d.closed.map((x) => x.r)} />
        <p className="muted tw-rec-note">{d.book.closes < d.book.needed ? `Short record: ${d.book.closes} of ${d.book.needed} closes needed for the planned test.` : 'A paper result is not proof of future performance.'} R is the result divided by the risk taken.</p>
        <button className="link tw-link-button" type="button" onClick={() => p.go('record')}>Every close</button>
      </section>

      <section aria-labelledby="h-feed" className="card feed">
        <div className="sec-head"><h2 id="h-feed">{nextShort ? `Queue for ${nextShort}` : 'What needs a look'}</h2><a className="link" href="/overview/">Full night</a></div>
        {!cards.length && <p className="muted">No pending actions, recorded changes or price warnings tonight.</p>}
        {!!cards.length && <ul className="rr">{(showAll ? cards : cards.slice(0, 4)).map((c) => {
          const row = d.open.find((x) => 'a:' + x.id === c.key);
          const tick = row && positionTick(row, p.ticks[c.sym]);
          return <li key={c.key}><FeedCard c={c} open={p.open} basis={row ? (tick ? tickBasis(tick, p.phase) : closeBasis(row.markDay)) + ' · observation only, not a recorded exit' : undefined} /></li>;
        })}</ul>}
        {cards.length > 4 && <div className="rr-foot"><button type="button" className="desk-toggle" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : 'Show all ' + cards.length + ' events'}</button><a href={d.asOf ? `/edition/${d.asOf}/` : '/edition/'}>Tonight's edition</a></div>}
      </section>

      <Desk names={[...cards.map(c => c.sym), ...d.open.map(o => o.sym), ...d.closed.map(o => o.sym)]}
        summary={cards[0] ? 'Check ' + cards[0].sym + ' and compare peers' : 'Review stocks in the paper book'} open={p.open} />
    </>
  );
}

/* The night's counts, opened in place (28 Dec 2026, owner: "when I click anything from this summary it should show details
   below here itself"). Each line lists its names from the same queue and open book the page already holds; nothing is fetched. */
const SKIP_WHY: [RegExp, string][] = [
  [/Already open or awaiting entry/i, 'Already open or waiting'], [/below the 90 threshold/i, 'Score below 90'], [/Per-symbol cap/i, 'Entered twice in 30 days'],
  [/outside the ranked shortlist/i, 'Outside the shortlist'], [/in one sector/i, 'Sector already holds 4'], [/already held/i, 'Name already held'], [/book is full/i, 'Book full'],
  [/Stop must be within|stop would sit/i, 'Stop too wide'], [/cooldown/i, 'Cooling off after a stop'], [/were already written by this rule/i, "Rule's 2-per-sector limit"],
  [/above the signal close/i, 'Gapped up at the open'], [/at or below the stop/i, 'Opened at the stop'], [/Missed entry|Research only|receipt/i, 'Missed entry window'],
  [/retired|Voided/i, 'Voided or retired'], [/costs more/i, 'One share above the ticket'],
];
const whyOf = (detail: string) => SKIP_WHY.find(([re]) => re.test(detail))?.[1] ?? 'Other reason';
function RunDetail({ k, d, ticks, open, now }: P & { k: string; now: number | null }) {
  const items = d.queue.find((g) => g.id === k)?.items ?? [];
  const notes = d.queue.find((g) => g.id === k)?.notes ?? [];
  const eng = (e: string) => ENG_NAME[e] ?? e;
  const by = (keys: string[]): DetailGroup[] => { const m = new Map<string, number>(); for (const x of keys) m.set(x, (m.get(x) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ key: label, label, count })); };
  if (k === 'open') {
    const rows = d.open.map((x) => { const r = liveR(x, positionTick(x, ticks[x.sym])?.px) ?? x.r; return { x, r }; }).sort((a, b) => (b.r ?? -99) - (a.r ?? -99));
    const sum = rows.reduce((a, y) => a + (y.r ?? 0), 0);
    return <DetailPanel id="run-open" title="Open positions" groups={by(d.open.map((x) => eng(x.engine)))} limit={10}
      rows={rows.map(({ x, r }) => ({ key: x.id, label: x.sym, note: `${eng(x.engine)} · ${x.left != null ? (x.left > 0 ? `${x.left} of ${x.horizon} sessions left` : 'time exit at the next close') : 'awaiting entry'}${x.t1Hit ? ' · first target filled' : ''}`, value: fmtR(r), tone: toneR(r), onClick: () => open(x.sym, x.id) }))}
      foot={`Open book ${fmtR(Math.round(sum * 100) / 100)} before costs${d.book.deployedInr != null ? ` · ₹${fmt.px(d.book.deployedInr, 0)} in use` : ''}. Tap a name for its chart and levels.`} empty="The book is empty tonight." />;
  }
  /* After 09:15 IST on the next session the open has happened: say that, instead of "enters at the next open". */
  const opened = d.nextDay != null && now != null && now >= Date.parse(d.nextDay + 'T03:45:00Z');
  const said = (t: string) => (opened ? t.replace(/enters at the next open, ([^·,]+?)(,|$| ·)/, 'its entry was decided at the $1 open; the fill is recorded after that close$2') : t);
  const rows: DetailRow[] = items.map((it, i) => ({ key: it.sym + it.engine + i, label: it.sym, note: `${eng(it.engine)} · ${said(it.detail)}`, value: typeof it.r === 'number' ? fmtR(it.r) : undefined, tone: typeof it.r === 'number' ? toneR(it.r) : undefined, onClick: () => open(it.sym) }));
  if (k === 'skipped') return <DetailPanel id="run-skipped" title="Passed over tonight" groups={by(items.map((it) => whyOf(it.detail)))} rows={rows} foot={[...notes, 'Passed over means a rule named it but the book did not take it, with the reason filed.'].join(' ')} />;
  if (k === 'closed') { const rs = items.map((it) => it.r).filter((r): r is number => typeof r === 'number'); const net = rs.reduce((a, r) => a + r, 0);
    return <DetailPanel id="run-closed" title="Closed at this close" groups={by(items.map((it) => (it.r ?? 0) > 0 ? 'Won' : 'Lost or flat'))} rows={rows} foot={rs.length ? `Net ${fmtR(Math.round(net * 100) / 100)} on these closes, after costs.` : undefined} />; }
  if (k === 'taken') return <DetailPanel id="run-taken" title="Picked tonight, bought at the next open" groups={by(items.map((it) => eng(it.engine)))} rows={rows} foot="A pick is bought at the next session's open, plus slippage, unless that open is more than 2% above the signal close or at the stop. The fill is recorded after that session's close." empty="No new name was picked at this close." />;
  return <DetailPanel id="run-due" title="Due at the next session" groups={by(items.map((it) => /time exit/.test(it.detail) ? 'Time limit at the close' : 'Waiting for the open'))} rows={rows} empty="Nothing falls due at the next session." />;
}

/* ─────────────── You ─────────────── */
/* Everything kept on this device, in one tab (20 Dec 2026): the Desk, the guardrails and the monthly review. */
function You(p: P) {
  const links: [string, string, string][] = [
    ['/desk/', 'My Desk', 'Followed names, notes, plans and paper trades, on this device'],
    ['/guardrails/', 'Guardrails', 'Your own limits, checked against the published book'],
    ['/guardrails/start/', 'Set your limits', 'Five short questions, kept on this device'],
    ['/guardrails/review/', 'This month, reviewed', 'The month of the paper book, read the way a review is'],
  ];
  const visit = useSinceVisit(p.d);
  return (
    <>
      <p className="lede">Your own layer over the public record. Nothing here leaves this device, and none of it changes the record.</p>
      {visit && <SmartStack title="Your visits" cards={[visit]} />}
      <ul className="tw-you">{links.map(([href, t, note]) => <li key={href}><a className="card" href={href}><b>{t}</b><small>{note}</small></a></li>)}</ul>
    </>
  );
}
const KIND_TAG: Record<Card['kind'], string> = { alert: 'Needs a look', due: 'Due at the next session', closed: 'Recorded close', taken: 'Picked tonight' };
const KIND_SHORT: Record<Card['kind'], string> = { alert: 'Watch', due: 'Due', closed: 'Closed', taken: 'Picked' };
function FeedCard({ c, open, basis }: { c: Card; open: (s: string, id?: string) => void; basis?: string }) {
  const tag = c.attention === 'stop' ? 'Stop watch' : c.attention === 'target' ? 'Target watch' : KIND_TAG[c.kind];
  const tone = c.r != null ? toneR(c.r) : c.attention === 'stop' ? 'down' : c.attention === 'target' ? 'up' : undefined;
  return (
    <button type="button" className="rr-row" data-kind={c.kind} data-attention={c.attention || undefined} onClick={() => open(c.sym, c.kind === 'alert' ? c.key.slice(2) : undefined)}>
      {/* 21 Dec 2026: no aria-label over the row: its visible words (value, engine, basis) are its accessible name, with the title said first. */}
      <span className="sr">{c.title}. </span>
      <span className="rr-name"><b>{c.sym}</b><small className="rr-wrap">{tag} · {c.detail}</small></span>
      <span className="rr-val"><b data-tone={tone}>{c.r != null ? fmtR(c.r) : KIND_SHORT[c.kind]}</b><small><span className="eng-dot" data-eng={c.engine} aria-hidden="true" />{c.engine}</small></span>
      {basis && <small className="rr-note">{basis}</small>}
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
function PosList(p: P & { compact?: boolean; limit?: number }) {
  if (!p.d.open.length) return <p className="muted">The book is empty tonight.</p>;
  return (
    <ul className="pos rr">
      {p.d.open.slice(0, p.limit).map((x) => <PosRow key={x.id} x={x} {...p} />)}
    </ul>
  );
}
function PosRow({ x, ticks, open, compact, phase }: P & { x: OpenPos; compact?: boolean }) {
  const tk = positionTick(x, ticks[x.sym]);
  const px = tk?.px ?? x.mark;
  const r = liveR(x, px) ?? x.r;
  const dayMove=tk ? tk.prev && tk.prev>0 ? (tk.px/tk.prev-1)*100 : null : x.closeMove;
  const n = near(r, x);
  const left = x.left != null ? (x.left > 0 ? `${x.left} of ${x.horizon} sessions left` : 'Time stop at the next close') : '';
  return (
    <li>
      <button type="button" className="rr-row" onClick={() => open(x.sym, x.id)} data-near={n || undefined}>
        <span className="rr-name pos-id"><b>{x.sym}</b><small><span className="eng-dot" data-eng={x.engine} aria-hidden="true" />{x.engine}{compact ? '' : ' · ' + x.name}</small></span>
        <span className="rr-val pos-px"><Roll value={px} prefix="₹" /><small data-tone={toneR(r)}>{fmtR(r)}</small></span>
        {!compact && <small className="rr-note pos-left">{tk ? tickBasis(tk, phase) : closeBasis(x.markDay)}{dayMove!=null?' · Day '+fmt.pct(dayMove):''}{left ? ' · ' + left : ''}{x.t1Hit ? ' · first target filled' : ''}{n === 'stop' ? ' · near its stop' : n === 'target' ? ' · near its first target' : ''}</small>}
      </button>
    </li>
  );
}
function OpenValue({d,ticks,phase,state}:P) {
  const rows=d.open.map(x=>{const q=positionTick(x,ticks[x.sym]);return {qty:x.qty,mark:x.mark,net:x.net,price:q?.px,t:q?.t,r:liveR(x,q?.px)};});
  if(!rows.length) return null;
  const settled=settledBook(d.open,state);
  const filed=settled&&rows.every(x=>x.net!=null&&Number.isFinite(x.net)) ? rows.reduce((s,x)=>s+Math.round(x.net!*100),0)/100:null;
  const estimate=markTotal(rows);
  const quoted=rows.filter(x=>x.r!=null).length;
  const recorded=bookLive(d.open, {});
  const latestR=quoted===rows.length ? Math.round(rows.reduce((a,x)=>a+(x.r??0),0)*100)/100 : null;
  const displayR=latestR??(d.open.every(x=>x.r!=null)?recorded.r:null);
  const signed=(n:number)=>(n<0?'−':n>0?'+':'')+'₹'+fmt.px(Math.abs(n));
  return <section className="card hero" aria-label="Open paper book" data-market-total>
    <div className="hero-head"><span>{latestR==null?'Open book · recorded closes':phase==='closed'?'Open book · last trades':'Open book · delayed'}</span><span className="muted">{settled?rows.length:quoted}/{rows.length} {settled?"at close":"quotes"}</span></div>
    <div className="tw-hero-num" data-tone={toneR(displayR)}>{(displayR??0)>0&&<span className="hero-sign">+</span>}<Roll className="hero-num" value={displayR} dp={2}/><span className="hero-unit">R <small>before costs</small></span></div>
    {estimate.delta!=null && <p className="hero-sub">{estimate.net!=null && <>Estimated open P&amp;L <b className="nowrap">{signed(estimate.net)}</b> · </>}<span className="nowrap">{signed(estimate.delta)}</span> since recorded marks</p>}
    {latestR!=null && <p className="muted">Yahoo Finance · {phase==='closed'?'last trades':'delayed'} · oldest {quoteStamp(Math.min(...rows.map(x=>x.t!)))}{estimate.net!=null?' · charges held at close':''}</p>}
    {settled && <p className="hero-sub">Market closed · {filed!=null?'Open P&L after modelled costs '+signed(filed):'All positions marked at the published close'}</p>}
    {!settled && latestR==null && <p className="muted">{phase==='auction'?'Auction in progress. ':''}Current total requires all positions. Showing recorded marks.</p>}
    <p className="muted">Price-based R before costs · {longDate(d.asOf)} close {d.open.every(x=>x.r!=null)?fmtR(recorded.r):'unavailable'}{d.book.deployedInr!=null?` · ₹${fmt.px(d.book.deployedInr,0)} deployed on paper`:''}.</p>
  </section>;
}
function Book(p: P) {
  return (
    <>
      <OpenValue {...p} />
      <section className="card" aria-labelledby="h-pos">
        <div className="card-head"><h2 id="h-pos">Positions</h2><a className="link" href="/book/">Every position in full</a></div>
        <p className="muted">Soonest time stop first.</p>
        <p className="muted pos-key">Each bar runs from the stop (left) to the second target (right).</p>
        <PosList {...p} />
      </section>
    </>
  );
}

/** What the page already holds about an open position, so the summary stands at once and still stands offline. */
const seedOf = (o: OpenPos): PaperPosition[] => (o.entryDay ? [{ id: o.id, book: 'Tripwire', rule: ENG_NAME[o.engine] ?? o.engine, state: 'open', signal: o.asOf, entry: { day: o.entryDay, px: o.entry }, stop: o.t1Hit ? o.entry : o.stop,
  targets: [o.t1R, o.t2R].flatMap((m) => (m == null ? [] : [{ px: Math.round((o.entry + m * (o.entry - o.stop)) * 100) / 100 }])), left: o.left == null ? null : Math.max(0, o.left), mark: o.mark != null && o.markDay ? { px: o.mark, day: o.markDay } : null, qty: o.qty, why: [], href: `/book/${o.sym.replace(/&/g, '_')}/` }] : []);
function PosSheet({ sym, entry, d, ticks, phase, state }: P & { sym: string }) {
  const matches = d.open.filter(o => o.sym === sym);
  const [selected, setSelected] = useState(entry);
  const x = matches.find(o => o.id === selected) ?? matches[0];
  const closed = d.closed.filter((c) => c.sym === sym);
  const load = useMemo(() => priceLoader(sym), [sym]);
  const tk = x ? positionTick(x, ticks[sym]) : undefined;
  const px = tk?.px ?? x?.mark ?? null;
  const r = x ? liveR(x, px) ?? x.r : null;
  const quote = ticks[sym];
  const seed = useMemo(() => matches.flatMap(seedOf), [d.open, sym]);
  const pos = usePositions(sym, seed), layers = usePositionLayers(pos.list, x?.id), live = quote?.t != null ? { px: quote.px, t: quote.t } : null;
  return (
    <div className="ss">
      <p className="ss-kicker">{x ? <><span className="engine-code" data-eng={x.engine}>{x.engine}</span>{ENG_NAME[x.engine] ?? x.engine} · taken on the close of {longDate(x.asOf)}</> : (d.queue.find((g) => g.id === 'taken')?.items ?? []).some((it) => it.sym === sym) ? `Picked on the ${longDate(d.asOf)} close · bought at the next open` : 'Not in the open book'}</p>
      <h2 className="ss-name">{x?.name ?? sym}</h2>
      {(!x || phase==='auction') && <PriceList rows={[d.prices?.find(r=>r.sym===sym)??{sym}]} state={state}/>}
      {matches.length > 1 && <label className="desk-entry">Paper entry <select value={x?.id} onChange={ev => setSelected(ev.target.value)}>
        {matches.map((row, i) => <option key={row.id} value={row.id}>{i + 1} · {row.engine} · {longDate(row.asOf)}</option>)}
      </select></label>}
      <Research sym={sym} key={sym} />
      {x && <><div className="ss-price"><Roll value={px} prefix="₹" className="ss-px" /><R r={r} big /></div><p className="muted">{r != null && <>{fmtR(r)} is since entry; 1R is the amount risked down to the first stop<br /></>}{tk ? tickBasis(tk, phase) + ' · before costs' : closeBasis(x.markDay)}</p></>}
      <div className="ss-chart">
        <PowerChart id={sym} name={sym} size="sheet" range="6M" load={load} live={live} levels={layers.levels} levelsLabel={layers.levelsLabel} markers={layers.markers} markersLabel="Fills and exits" defaultLayers={['levels', 'markers']} layersKey="tripwire-chart-layers-v1" styleKey="tripwire-chart-style-v1" />
      </div>
      <PositionSummary state={pos} live={live} focus={x?.id} books={['Tripwire']} noLink />
      {pos.failed && closed.length > 0 && (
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
  const [opts, setOpts] = useState({ engine: '', outcome: '', from: '', to: '' });
  const change = (k: keyof typeof opts, v: string) => { setOpts((prior) => ({ ...prior, [k]: v })); setN(20); };
  const filtered = recordsFor(d.closed, opts);
  const exportRows = () => {
    const url = URL.createObjectURL(new Blob([recordCsv(filtered)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'tripwire-paper-closes.csv'; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const curve = useMemo(() => ({ full: { t: d.curve.map((x) => Date.parse(x.d + 'T10:00:00Z') / 1000), c: d.curve.map((x) => x.r) } }), [d.curve]);
  const wins = d.closed.filter((x) => x.r > 0).length;
  return (
    <>
      <section className="card hero" aria-label="The record">
        <div className="hero-head"><span>Every close, net</span><R r={d.book.totalR} /></div>
        <div className="ss-chart">{d.curve.length > 1 ? <PowerChart name="Running total in R" unit="value" size="sheet" data={curve} format={fmtR} axis={(v) => v.toFixed(Math.abs(v) >= 10 || v === 0 ? 0 : 1).replace('-', '−')} seriesLabel="Running total by exit day" /> : <p className="muted chart-empty">The curve starts with the second close.</p>}</div>
        <div className="ss-grid">
          <Fact k="Closes" v={String(d.book.closes)} /><Fact k="Winning paper closes" v={d.closed.length ? `${wins} of ${d.closed.length}` : '—'} /><Fact k="Average close" v={fmtR(d.book.expectancy)} />
        </div>
        <p className="muted">{d.book.closes < d.book.needed ? `${d.book.closes} of the ${d.book.needed} closes in the planned test. A short paper record is not evidence of future performance.` : `Past the ${d.book.needed} closes a fair test needs. Still paper, still not proof.`}</p>
      </section>
      <section className="card" aria-labelledby="h-eng">
        <div className="card-head"><h2 id="h-eng">By rule</h2></div>
        <ul className="eng-rows">{d.engines.map((e) => <li key={e.id}><span><span className="engine-code" data-eng={e.id}>{e.id}</span>{e.name}</span><small className="muted">{e.n} closes{e.winRate != null ? ` · ${Math.round(e.winRate)}% won` : ''}</small><R r={e.totalR} /></li>)}</ul>
      </section>
      <section className="card" aria-labelledby="h-closes">
        <div className="card-head"><h2 id="h-closes">Closed paper trades</h2><a className="link" href="/record/#closed">Full record</a></div>
        <div className="tw-record-filter" role="group" aria-label="Filter closed paper trades">
          <label>Rule<select value={opts.engine} onChange={(e) => change('engine', e.target.value)}><option value="">All rules</option>{[...new Set(d.closed.map((x) => x.engine))].map((id) => <option key={id} value={id}>{ENG_NAME[id] ?? id}</option>)}</select></label>
          <label>Result<select value={opts.outcome} onChange={(e) => change('outcome', e.target.value)}><option value="">All outcomes</option><option value="gain">Wins</option><option value="loss">Losses</option><option value="flat">Flat</option></select></label>
          <label>From exit date<input type="date" value={opts.from} onChange={(e) => change('from', e.target.value)} /></label>
          <label>Through exit date<input type="date" value={opts.to} onChange={(e) => change('to', e.target.value)} /></label>
        </div>
        <p className="muted" role="status">{opts.from && opts.to && opts.from > opts.to ? 'From date must not come after the through date.' : `${filtered.length} of ${d.closed.length} recorded closes`}</p>
        <div className="tw-record-actions"><button type="button" className="link tw-link-button" disabled={!filtered.length} onClick={exportRows}>Download filtered CSV</button><a className="link" href="/record/#sitout">Not taken</a><a className="link" href="/record/#voids">Skips and corrections</a></div>
        <ul className="closed">{filtered.slice(0, n).map((x, i) => <li key={i}><button type="button" onClick={() => p.open(x.sym)}><b>{x.sym}</b><small>{longDate(x.exitDay)} · {x.engine}</small></button><R r={x.r} /></li>)}</ul>
        {filtered.length > n && <button type="button" className="btn btn-ghost" onClick={() => setN((v) => v + 40)}>Show more</button>}
      </section>
    </>
  );
}

/* ─────────────── Rules ─────────────── */
function Rules(p: P) {
  const [close,setClose]=useState(false);
  const reduce = useMedia('(prefers-reduced-motion: reduce)');
  return (
    <>
      <p className="lede">Three written rules run on every close. Each names its stocks, its stop and its time limit before the next open, and the record keeps every result, good or bad.</p>
      {p.d.review && <ReviewCard review={p.d.review} id="tw-review-rules" />}
      <PriceChoice close={close} change={setClose}/>
      {p.d.engines.map((e, i) => (
        <section key={e.id} className="card rule" aria-labelledby={`h-${e.id}`}>
          <div className="card-head"><h2 id={`h-${e.id}`}><span className="engine-code" data-eng={e.id}>{e.id}</span>{e.name}</h2><R r={e.totalR} /></div>
          <p>{e.line}.</p>
          <PriceList rows={[...new Map((p.d.prices??[]).filter(x=>x.engine===e.id).map(x=>[x.sym,x])).values()]} state={p.state} close={close}/>
          <div className="ss-grid">
            <Fact k="Time limit" v={`${e.horizon} sessions`} /><Fact k="Closes" v={String(e.n)} /><Fact k="Average" v={fmtR(e.avgR)} />
          </div>
          <a className="link" href={`/engines/#x-${e.id}`}>Its tests, funnel and scorecard{reduce ? '' : ' →'}</a>
        </section>
      ))}
      <section className="card"><div className="card-head"><h2>How a trade works</h2></div>
        <ol className="steps"><li>After the close, each rule screens the market and names its picks with a stop.</li><li>The book takes a pick at the next open.</li><li>The whole position is held until the stop or the time limit. Picks made before 28 Dec 2026 keep their old plan: half sold at the first target, the rest at the second target, the stop or the time limit.</li><li>Every exit lands in the record, in R: the result divided by the risk taken.</li></ol>
        <a className="link" href="/rules/">The rule book, every test in words</a>
        <a className="link" href="/method/">The full method</a>
      </section>
    </>
  );
}

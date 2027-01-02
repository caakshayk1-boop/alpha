import { useEffect, useMemo, useRef, useState } from 'react';
import { PriceBasis } from './PriceBasis.tsx';
import { subscribeScreenQuotes, quoteStamp, type LiveState } from './live.ts';
import ScreenPrice from './ScreenPrice.tsx';
import {editionDayMove,currentPrice} from '../lib/screener-price.ts';
import {initialScreenView,readScreenView,saveScreenView,screenView,screenViewParams,type ScreenView} from '../lib/screen-view.ts';
import {holdOrder, inOrder, type Held} from '../lib/hold-order.ts';
import {longDate, num} from '../lib/format.ts';
import {readCompare, toggleCompare, COMPARE_EVENT, COMPARE_MAX} from '../lib/compare-store.ts';

/** The screen: every company, filtered by sector and size, sorted by any column, 50 to a page. Filters live in the URL (?sector=&size=&sort=)
 *  so a screen can be shared; an explicitly saved view is local to this browser. Missing figures sort last and are named, not dashed. */
type Row = [string, string, string | null, string | null, number | null, number | null, number | null, number | null, number | null, number | null, number | null, (string | null)?, boolean?];
/* A missing figure is a named absence, never a bare dash (Wave 4B): the word says which absence it is.
   The Day column's absence is a dating fact — the edition did not measure this company at its close
   (priced at the previous close, or flagged) and no delayed quote has supplied a move — so it is named
   for the close it is not dated to. The rest are simply figures the screen did not publish. */
const COLS = [
  { k: 'comp', i: 9, label: 'Score', fmt: (v: number) => v.toFixed(1), empty: 'Not scored' },
  { k: 'r1d', i: 5, label: 'Day', fmt: (v: number) => sgn(v), empty: 'Move unavailable' },
  { k: 'rsi', i: 21, label: 'RSI', fmt: (v: number) => v.toFixed(1), empty: 'Not published' },
  { k: 'r1m', i: 6, label: '1 month', fmt: (v: number) => sgn(v), empty: 'Not published' },
  { k: 'pe', i: 7, label: 'P/E', fmt: (v: number) => v.toFixed(1), empty: 'Not published' },
  { k: 'roce', i: 8, label: 'ROCE, median', fmt: (v: number) => `${v.toFixed(1)}%`, empty: 'Not published' },
  { k: 'mcap', i: 10, label: 'Market value ₹ cr', fmt: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }), empty: 'Not published' },
] as const;
/* The family's RSI band words — the same five thresholds lib/changes.ts (rsiBand) and the company
   pages print, so a band named here is the band named everywhere. The RSI itself is the feed's
   published per-row figure (screen-lite index 21, appended for the Change Inbox); the Screen page
   reads it now, it derives nothing. */
const rsiBandWord = (v: number) => (v >= 70 ? 'burning hot' : v >= 55 ? 'warm' : v >= 45 ? 'near neutral' : v >= 30 ? 'cool' : 'cold');
const moveWordOf = (v: number) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
const sgn = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;
const cls = (v: number | null) => (v == null ? '' : v > 0 ? 'up' : v < 0 ? 'down' : '');
const slug = (s: string) => s.toUpperCase().replace(/&/g, '_');
const SIZES: [ScreenView['size'], string][] = [['', 'All sizes'], ['large', 'Large'], ['mid', 'Mid'], ['small', 'Small'], ['micro', 'Micro']];
const PAGE = 50;

type Coverage = { total: number; atEdition: number; behind: number; behindDay: string | null; undated: number; editionDay: string | null };
export default function Screener({ coverage }: { coverage?: Coverage }) {
  const [data, setData] = useState<{ as_of: string | null; rows: Row[] } | null>(null); const [err, setErr] = useState(false);
  const [view,setView]=useState<ScreenView>(()=>screenView(null));
  const {sector,size,sort,q,publishedOnly}=view;
  const [page,setPage]=useState(0),[saveNote,setSaveNote]=useState('');
  /* On a phone the filter panel stands collapsed behind its own toggle (CSS below 760px only —
     on a wide screen the panel is simply open, whatever this says), so the table, not the
     controls, is the page's first screen. */
  const [filtersOpen,setFiltersOpen]=useState(false);
  const activeFilters=(sector?1:0)+(size?1:0)+(q.trim()?1:0);
  /* The compare tray, addable from any row (blueprint §7 W-09): one shared subscription for the whole
     table — the tray's symbols, mirrored here so each row's switch can say whether its company is in,
     and refuse a fifth name the same way the dossier's switch does. */
  const [traySyms,setTraySyms]=useState<string[]>([]);
  useEffect(() => {
    const sync=()=>setTraySyms(readCompare().map((x)=>x.sym));
    sync();
    window.addEventListener(COMPARE_EVENT,sync);
    window.addEventListener('storage',sync);
    return ()=>{window.removeEventListener(COMPARE_EVENT,sync);window.removeEventListener('storage',sync);};
  }, []);
  const updateView=(patch:Partial<ScreenView>)=>{setView(v=>screenView({...v,...patch}));setPage(0);setSaveNote('');};
  useEffect(() => {
    let saved:ScreenView|null=null;
    try { saved=readScreenView(window.localStorage); } catch { /* restricted origin */ }
    setView(initialScreenView(new URLSearchParams(location.search),saved ? {...saved,publishedOnly:false} : null));
    // A long-running screen must also pick up the newly published close.
    // Refresh this slow-changing dataset separately from the quote channel.
    let pending: AbortController | undefined, disposed=false, lastRead=0;
    async function read() {
      if (disposed || pending || document.visibilityState==='hidden') return;
      const controller=pending=new AbortController();
      const timeout=window.setTimeout(()=>controller.abort(),15000);
      try {
        const res=await fetch('/data/screen-lite.json',{signal:controller.signal,cache:'no-cache'});
        if (!res.ok) throw new Error('Screen unavailable');
        const next=await res.json();
        if (!next || !Array.isArray(next.rows) || !next.rows.length) throw new Error('Invalid screen');
        if (!disposed) {
          setData(old=>old?.as_of && (!next.as_of || old.as_of>next.as_of) ? old : next);
          lastRead=Date.now();
          setErr(false);
        }
      } catch { if (!disposed) setErr(true); }
      finally { window.clearTimeout(timeout); pending=undefined; }
    }
    const wake=()=>{ if (Date.now()-lastRead>=300000) void read(); };
    const timer=window.setInterval(wake,60000);
    document.addEventListener('visibilitychange',wake);
    window.addEventListener('online',read);
    window.addEventListener('askakshay:refresh-prices',wake);
    void read();
    return ()=>{
      disposed=true; pending?.abort(); window.clearInterval(timer);
      document.removeEventListener('visibilitychange',wake);
      window.removeEventListener('online',read);
      window.removeEventListener('askakshay:refresh-prices',wake);
    };
  }, []);
  useEffect(() => {
    if (!data) return;
    const u=screenViewParams(new URLSearchParams(location.search),view);
    history.replaceState(history.state,'',`${location.pathname}${u.toString() ? `?${u}` : ''}${location.hash}`);
  }, [view,data]);
  const keepScreen=()=>{
    let saved=false;
    try { saved=saveScreenView(window.localStorage,view); } catch { /* restricted origin */ }
    setSaveNote(saved?'Filters saved on this device. New screens open on Current.':'This browser did not confirm the save. Your filters are still open here.');
  };
  const [live,setLive]=useState<LiveState|null>(null);
  const hasRows=!!data?.rows?.length;
  useEffect(()=>{if(hasRows)return subscribeScreenQuotes(setLive);},[hasRows]);
  const quotes=useMemo(()=>{
    const newer=new Map<string,ReturnType<typeof currentPrice>>();
    if (publishedOnly || !data || !live?.fresh) return newer;
    for (const row of data.rows) {
      const q=currentPrice(live.quotes.get(row[0]),row[4],row[11],live.markSession,row[12]===true,live.phase==='closed');
      if (q) newer.set(row[0],q);
    }
    return newer;
  },[data,live,publishedOnly]);
  const base=useMemo(()=>data?.rows.map(row=>{
    const q=quotes.get(row[0]);
    const r=[...row] as Row;
    // Never pair a current price with a different session’s day move.
    r[5]=q ? q.pct : editionDayMove(r[5],r[11]??null,data?.as_of??null,r[12]===true);
    return r;
  })??[],[data,quotes]);
  const sectors = useMemo(() => [...new Set((data?.rows ?? []).map((r) => r[2] ?? 'Unclassified'))].sort(), [data]);
  const col = COLS.find((c) => c.k === sort) ?? COLS[0];
  const order = useMemo(() => {
    const t = q.trim().toLowerCase();
    return base.filter((r) => (!sector || (r[2] ?? 'Unclassified') === sector) && (!size || r[3] === size) && (!t || r[0].toLowerCase().includes(t) || r[1].toLowerCase().includes(t)))
      .sort((a, b) => (b[col.i] == null ? -1 : 0) - (a[col.i] == null ? -1 : 0) || ((b[col.i] as number) ?? 0) - ((a[col.i] as number) ?? 0));
  }, [base, sector, size, q, col]);
  const held = useRef<Held | null>(null);
  held.current = holdOrder(held.current, [sector, size, q, col.k, publishedOnly, base.length, quotes.size > 0].join('|'), () => order.map((r) => r[0]), Date.now());
  const rows = inOrder(order, (r) => r[0], held.current.ids);
  if (err && !data) return <div className="panel pad"><p role="status">The company list could not be loaded.</p><button type="button" className="btn" onClick={()=>window.dispatchEvent(new Event('askakshay:refresh-prices'))}>Try again</button></div>;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const activePage = Math.min(page,pages-1);
  const shown = rows.slice(activePage * PAGE, (activePage+1)*PAGE);
  return (
    <div className="screener">
      <aside className="panel filters" aria-label="Filters" data-open={filtersOpen}>
        <button type="button" className="filters-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((o) => !o)}><span>Filters{activeFilters ? ` · ${activeFilters} on` : ''}</span><span aria-hidden="true">{filtersOpen ? '−' : '+'}</span></button>
        <div className="fgroup"><label htmlFor="f-q" className="t-heading">Find</label><input id="f-q" className="input" value={q} onChange={(e) => { updateView({q:e.target.value}); }} placeholder="Name or symbol" /></div>
        <div className="fgroup"><h2 className="t-heading">Sector</h2><div className="chips">{['', ...sectors].map((s) => <button key={s || 'all'} type="button" className="chip" aria-pressed={sector === s} onClick={() => updateView({sector:s})}>{s || 'All sectors'}</button>)}</div></div>
        <div className="fgroup"><h2 className="t-heading">Size</h2><div className="chips">{SIZES.map(([v, l]) => <button key={l} type="button" className="chip" aria-pressed={size === v} onClick={() => updateView({size:v})}>{l}</button>)}</div><p className="asof">Sizes are the screen’s own market-value tiers; a company without one appears only under All sizes.</p></div>
        <button type="button" className="btn" disabled={!data} onClick={keepScreen}>Keep this screen</button>
        <p className="asof" role="status">{saveNote}</p>
      </aside>
      <section className="panel results" aria-label="Results">
        <header><p aria-live="polite"><b className="num">{data ? rows.length.toLocaleString('en-IN') : '…'}</b>{' '}companies, sorted by {col.label.toLowerCase()}</p>
          {data && <p className="asof">Fundamentals · {data.as_of?longDate(data.as_of):'undated'}{coverage?.behind ? ` · ${num(coverage.behind)} older closes` : ''}</p>}
        </header>
        <div className="price-choice">
          {err && <p role="status">Could not refresh the company list. Keeping the last available edition.</p>}
          <PriceBasis close={publishedOnly} checkedAt={live?.checkedAt} change={publishedOnly=>setView(v=>({...v,publishedOnly}))} />
          <p className="asof">{publishedOnly ? 'Last published close · '+(data?.as_of?longDate(data.as_of):'see row dates')
            : quotes.size ? `${num(quotes.size)} delayed ${live?.phase==='closed'?'last trades':live?.phase==='auction'?'auction observations':'quotes'} · newest ${quoteStamp(Math.max(...Array.from(quotes.values(),v=>v?.t??0)))} · Yahoo Finance`
            : live?.phase==='closed' && data?.as_of && live.markSession===data.as_of ? 'Market closed · published closes · '+longDate(data.as_of)
            : live?.checkedAt ? 'No newer quotes available. Showing dated closes.' : 'Checking prices…'}
            {!publishedOnly && !!live?.checkedAt && live.received===0 && quotes.size>0 ? ' Refresh failed. Showing earlier quotes.' : ''}</p>
        </div>
        <div className="table-box" tabIndex={0} data-loading={!data || undefined}><table className="tbl">
          <thead><tr><th scope="col">Company</th><th scope="col" className="sec">Sector</th><th scope="col" className="r">Price ₹</th>{COLS.map((c) => <th key={c.k} scope="col" className="r" aria-sort={sort === c.k ? 'descending' : undefined}><button type="button" className="sortbtn" aria-pressed={sort === c.k} onClick={() => updateView({sort:c.k})}>{c.label}</button></th>)}</tr></thead>
          <tbody>{!data ? <tr><td colSpan={3 + COLS.length} className="asof">Loading the screen.</td></tr> : shown.map((r) => <tr key={r[0]} data-sym={r[0]}>
            <th scope="row"><a href={`/company/${slug(r[0])}/`} className="co"><b>{r[0]}</b><small>{r[1]}</small></a>{(() => { const inTray=traySyms.includes(r[0]); const trayFull=!inTray && traySyms.length>=COMPARE_MAX; return <button type="button" className="cmp-add" aria-pressed={inTray} disabled={trayFull} aria-label={inTray ? `Remove ${r[1]} from compare` : trayFull ? `The compare tray holds ${COMPARE_MAX}; remove one first` : `Add ${r[1]} to compare`} onClick={() => toggleCompare({sym:r[0],name:r[1]})}>{inTray ? 'In tray' : trayFull ? 'Tray full' : '+ Compare'}</button>; })()}</th>
            <td className="sec"><span className="sec-chip">{r[2] ?? 'Unclassified'}</span></td><td className="r"><ScreenPrice price={r[4]} quote={quotes.get(r[0])} close={r[11]} editionDay={data.as_of} flagged={r[12]===true} afterHours={live?.phase==='closed'} dated /></td>
            {COLS.map((c) => { const raw = (r as unknown as unknown[])[c.i]; const v = typeof raw === 'number' && Number.isFinite(raw) ? raw : null; return <td key={c.k} className={`r ${c.k === 'r1d' || c.k === 'r1m' ? cls(v) : ''}`}>{v == null ? <span className="empty-cell">{c.empty}</span>
              : c.k === 'comp' ? <span className="score-cell"><span className="score-track" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.max(0, v))}%` }}></i></span><b>{c.fmt(v)}</b></span>
              : c.k === 'r1d' ? <>{c.fmt(v)} <span className="move-word">{moveWordOf(v)}</span></>
              : c.k === 'rsi' ? <>{c.fmt(v)} <span className="rsi-band">{rsiBandWord(v)}</span></>
              : c.fmt(v)}</td>; })}</tr>)}
          </tbody>
        </table></div>
        {data && !rows.length && <div className="pad"><p>No company matches these filters.</p><button type="button" className="btn" onClick={() => { updateView({sector:'',size:'',q:''}); }}>Clear filters</button></div>}
        <footer className="pager"><button type="button" className="btn" disabled={activePage === 0} onClick={() => setPage(activePage - 1)}>Previous</button><span className="asof">Page {activePage + 1} of {pages}</span><button type="button" className="btn" disabled={activePage >= pages - 1} onClick={() => setPage(activePage + 1)}>Next</button></footer>
      </section>
    </div>
  );
}

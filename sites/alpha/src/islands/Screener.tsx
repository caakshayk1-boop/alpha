import { useEffect, useMemo, useState } from 'react';
import { subscribeLive, istTime, type LiveState } from './live.ts';

/** The screen: every company, filtered by sector and size, sorted by any column, 50 to a page. Filters live in the URL (?sector=&size=&sort=)
 *  so a screen can be shared; the last one used is kept in "alpha-screen-saved" (the old Alpha's key). Missing figures sort last and show a dash. */
type Row = [string, string, string | null, string | null, number | null, number | null, number | null, number | null, number | null, number | null, number | null];
const COLS = [
  { k: 'comp', i: 9, label: 'Score', fmt: (v: number) => v.toFixed(1) },
  { k: 'r1d', i: 5, label: 'Day', fmt: (v: number) => sgn(v) },
  { k: 'r1m', i: 6, label: '1 month', fmt: (v: number) => sgn(v) },
  { k: 'pe', i: 7, label: 'P/E', fmt: (v: number) => v.toFixed(1) },
  { k: 'roce', i: 8, label: 'ROCE, median', fmt: (v: number) => `${v.toFixed(1)}%` },
  { k: 'mcap', i: 10, label: 'Market value ₹ cr', fmt: (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 0 }) },
] as const;
const sgn = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;
const cls = (v: number | null) => (v == null ? '' : v > 0 ? 'up' : v < 0 ? 'down' : '');
const slug = (s: string) => s.toUpperCase().replace(/&/g, '_');
const SIZES: [string, string][] = [['', 'All sizes'], ['large', 'Large'], ['mid', 'Mid'], ['small', 'Small'], ['micro', 'Micro']];
const PAGE = 50;

export default function Screener() {
  const [data, setData] = useState<{ as_of: string | null; rows: Row[] } | null>(null); const [err, setErr] = useState(false);
  const [sector, setSector] = useState(''); const [size, setSize] = useState(''); const [sort, setSort] = useState<string>('comp'); const [q, setQ] = useState(''); const [page, setPage] = useState(0);
  useEffect(() => {
    const u = new URLSearchParams(location.search); let saved: Record<string, string> = {};
    try { saved = JSON.parse(localStorage.getItem('alpha-screen-saved') ?? '{}') ?? {}; if (Array.isArray(saved)) saved = {}; } catch { saved = {}; }
    setSector(u.get('sector') ?? saved.sector ?? ''); setSize(u.get('size') ?? saved.size ?? ''); setSort(u.get('sort') ?? saved.sort ?? 'comp');
    fetch('/data/screen-lite.json').then((r) => r.json()).then(setData).catch(() => setErr(true));
  }, []);
  useEffect(() => {
    if (!data) return; const u = new URLSearchParams(); if (sector) u.set('sector', sector); if (size) u.set('size', size); if (sort !== 'comp') u.set('sort', sort);
    history.replaceState(null, '', `${location.pathname}${u.toString() ? `?${u}` : ''}`); setPage(0);
  }, [sector, size, sort, data]);
  // the live market (live.ts): while NSE trades, Price and Day follow the delayed quotes and the Day sort uses them; otherwise the close stands
  const [live, setLive] = useState<LiveState | null>(null);
  useEffect(() => { if (!data) return undefined; const off = subscribeLive(setLive, data.as_of); return () => { off(); }; }, [data]);
  const base = useMemo(() => (data && live?.fresh ? data.rows.map((r) => { const q = live.quotes.get(r[0]); if (!q) return r; const c = [...r] as Row; c[4] = q.px; c[5] = q.pct; return c; }) : data?.rows ?? []), [data, live]);
  const sectors = useMemo(() => [...new Set((data?.rows ?? []).map((r) => r[2]).filter((s): s is string => !!s))].sort(), [data]);
  const col = COLS.find((c) => c.k === sort) ?? COLS[0];
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return base.filter((r) => (!sector || r[2] === sector) && (!size || r[3] === size) && (!t || r[0].toLowerCase().includes(t) || r[1].toLowerCase().includes(t)))
      .sort((a, b) => (b[col.i] == null ? -1 : 0) - (a[col.i] == null ? -1 : 0) || ((b[col.i] as number) ?? 0) - ((a[col.i] as number) ?? 0));
  }, [base, sector, size, q, col]);
  if (err) return <div className="panel pad"><p>The screen could not be loaded. Check the connection and reload the page.</p></div>;
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE); const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  return (
    <div className="screener">
      <aside className="panel filters" aria-label="Filters">
        <div className="fgroup"><label htmlFor="f-q" className="t-heading">Find</label><input id="f-q" className="input" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Name or symbol" /></div>
        <div className="fgroup"><h2 className="t-heading">Sector</h2><div className="chips">{['', ...sectors].map((s) => <button key={s || 'all'} type="button" className="chip" aria-pressed={sector === s} onClick={() => setSector(s)}>{s || 'All sectors'}</button>)}</div></div>
        <div className="fgroup"><h2 className="t-heading">Size</h2><div className="chips">{SIZES.map(([v, l]) => <button key={l} type="button" className="chip" aria-pressed={size === v} onClick={() => setSize(v)}>{l}</button>)}</div><p className="asof">Sizes are the screen’s own market-value tiers; a company without one appears only under All sizes.</p></div>
        <button type="button" className="btn" onClick={() => { try { localStorage.setItem('alpha-screen-saved', JSON.stringify({ sector, size, sort })); } catch { /* storage blocked */ } }}>Keep this screen</button>
      </aside>
      <section className="panel results" aria-label="Results">
        <header><p aria-live="polite"><b className="num">{data ? rows.length.toLocaleString('en-IN') : '…'}</b> companies, sorted by {col.label.toLowerCase()}</p><span className="asof">{live?.fresh && live.at ? `Price and day: ${live.open ? 'live' : 'to'} ${istTime(live.at)}, delayed. Other columns: close of ${data?.as_of ? new Date(`${data.as_of}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '—'}` : data?.as_of ? `Close of ${new Date(`${data.as_of}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })}` : ''}</span></header>
        <div className="table-box" tabIndex={0}><table className="tbl">
          <thead><tr><th scope="col">Company</th><th scope="col">Sector</th><th scope="col" className="r">Price ₹</th>{COLS.map((c) => <th key={c.k} scope="col" className="r" aria-sort={sort === c.k ? 'descending' : undefined}><button type="button" className="sortbtn" aria-pressed={sort === c.k} onClick={() => setSort(c.k)}>{c.label}</button></th>)}</tr></thead>
          <tbody>{!data ? <tr><td colSpan={9} className="asof">Loading the screen.</td></tr> : shown.map((r) => <tr key={r[0]}>
            <th scope="row"><a href={`/company/${slug(r[0])}/`} className="co"><b>{r[0]}</b><small>{r[1]}</small></a></th>
            <td className="sec">{r[2] ?? '—'}</td><td className="r">{r[4] == null ? '—' : r[4].toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            {COLS.map((c) => { const v = r[c.i] as number | null; return <td key={c.k} className={`r ${c.k === 'r1d' || c.k === 'r1m' ? cls(v) : ''}`}>{v == null ? '—' : c.fmt(v)}</td>; })}</tr>)}
          </tbody>
        </table></div>
        {data && !rows.length && <div className="pad"><p>No company matches these filters.</p><button type="button" className="btn" onClick={() => { setSector(''); setSize(''); setQ(''); }}>Clear filters</button></div>}
        <footer className="pager"><button type="button" className="btn" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</button><span className="asof">Page {page + 1} of {pages}</span><button type="button" className="btn" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>Next</button></footer>
      </section>
    </div>
  );
}

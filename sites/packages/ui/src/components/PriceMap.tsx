import { useEffect, useMemo, useState } from 'react';
import { Roll, fmt } from '../app-kit/ui.tsx';
import './price-map.css';

interface Row { sym: string; px: number | null; pct: number | null; t?: number | null; day?: string | null; sector?: string | null }
interface Props {
  title: string;
  rows: Row[];
  open: (symbol: string) => void;
  state?: { phase: string; markSession?: string; checkedAt?: number; received?: number } | null;
  offline: boolean;
  largeCaps?: boolean;
}
const ist = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const calendar = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Kolkata',day:'numeric',month:'short'});
const dateOf = (day?: string | null) => day && Number.isFinite(Date.parse(day)) ? calendar.format(Date.parse(day)) : '';
const level = (v: number | null) => v == null ? 0 : Math.abs(v) >= 3 ? 4 : Math.abs(v) >= 1.5 ? 3 : Math.abs(v) >= .5 ? 2 : 1;

// The tiles keep their positions across checks. Only dated quotes enter the intraday breadth.
export function PriceMap({title, rows, open, state, offline, largeCaps}: Props) {
  const [expanded, expand] = useState(false);
  const [sector, filter] = useState('');
  const [size, limit] = useState(50);
  const [requested, request] = useState(0);
  const checked = state?.checkedAt || 0;
  const busy = requested > checked;
  useEffect(() => {
    if (!busy) return;
    const id = window.setTimeout(() => request(0), 12500);
    return () => window.clearTimeout(id);
  }, [busy]);
  const sectors = useMemo(() => [...new Set(rows.map(r => r.sector).filter((x): x is string => !!x))].sort(), [rows]);
  const universe = expanded && sector ? rows.filter(r => r.sector === sector) : rows;
  const list = largeCaps ? universe.slice(0, expanded ? size : 50) : universe;
  const delayed = list.filter(x => !!x.t);
  const newest = Math.max(0, ...delayed.map(x => x.t!)) * 1000;
  const closed = state?.phase === 'closed';
  const auction = state?.phase === 'auction';
  const slow = !closed && !auction && newest > 0 && checked - newest > 90_000;
  const failed = checked > 0 && state?.received === 0;
  const label = offline ? 'Offline' : auction ? 'Closing auction' : !checked ? 'Checking prices…'
    : failed && !closed ? 'Retrying quotes' : slow ? 'Feed lagging' : newest ? closed ? 'Last trade' : 'Delayed' : 'Dated prices';
  const basis = newest ? calendar.format(newest) + ' · ' + ist.format(newest) + ' IST' : '';
  const display = expanded ? list : list.slice(0, 6);
  const settled = closed && !newest && !!state?.markSession && list.every(x=>x.day===state.markSession && x.px!=null);
  const daily = (newest ? delayed : list).filter(x => Number.isFinite(x.pct));
  const up = daily.filter(x => x.pct! > 0).length, down = daily.filter(x => x.pct! < 0).length;
  if (!rows.length) return null;
  return <section className="price-map" aria-label={title} data-expanded={expanded}>
    <div className="pm-head">
      <div><h2>{title}</h2><p data-late={offline || failed || slow}>{label}{basis && ' · ' + basis}</p></div>
      <button className="pm-control" type="button" aria-expanded={expanded} onClick={() => expand(!expanded)}>{expanded ? 'Collapse' : 'Heatmap'} <span aria-hidden="true">{expanded ? '−' : '+'}</span></button>
      <button className="pm-refresh" type="button" disabled={offline || busy} title="Refresh prices" aria-label="Refresh prices" onClick={() => {
        request(Date.now());
        window.dispatchEvent(new Event('askakshay:refresh-prices'));
      }}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/></svg></button>
    </div>
    {expanded && largeCaps && <div className="pm-filters">
      <select aria-label="Filter by sector" value={sector} onChange={e => filter(e.target.value)}>
        <option value="">All sectors</option>{sectors.map(s => <option key={s}>{s}</option>)}
      </select>
      {[50,150].map(n => <button key={n} type="button" aria-pressed={n === size} onClick={() => limit(n)}>Top {n}</button>)}
    </div>}
    {expanded && <div className="pm-summary">
      <span>{largeCaps ? 'By market cap · ' : ''}{list.length} names</span>
      {daily.length > 0 && <b>↑ {up} up · ↓ {down} down · {daily.length-up-down} flat</b>}
    </div>}
    <div className="pm-grid">
      {display.map(x => {
        const lag = !!x.t && !closed && !auction && checked - x.t*1000 > 90_000;
        const stamp = x.t ? (lag ? 'Older · ' : '') + ist.format(x.t*1000) : x.px != null ? 'Close ' + dateOf(x.day) : 'Unavailable';
        const move = x.pct == null ? '—' : fmt.pct(x.pct);
        const text = x.sym + ' · ' + (x.px == null ? 'No price' : '₹' + fmt.px(x.px)) + ' · ' + move + ' · ' + stamp + (x.t ? ' IST' : '');
        return <button type="button" className="pm-tile" key={x.sym} onClick={() => open(x.sym)}
          data-side={x.pct == null || x.pct === 0 ? 'even' : x.pct > 0 ? 'up' : 'down'} data-level={level(x.pct)} title={text} aria-label={text}>
          <b>{x.sym}</b><Roll key={x.t ? 'trade' : 'close'} value={x.px} prefix="₹" /><strong>{move}</strong>
          {(expanded || lag || !x.t) && <small>{stamp}</small>}
        </button>;
      })}
    </div>
    <div className="pm-info">
      <span>{!offline && newest ? delayed.length + '/' + list.length + ' delayed · Yahoo Finance' : settled ? list.length+'/'+list.length+' at close' : 'Published prices'}{daily.length ? ' · 1D' : ''}</span>
      <span>{busy ? 'Checking…' : offline ? 'Updates paused' : checked ? 'Checked ' + ist.format(checked) + ' IST' : 'Waiting for quotes'}</span>
    </div>
    {auction && <p className="pm-note">Auction window · indicative prices only. Published records stay unchanged.</p>}
    {expanded && <p className="pm-note">Stronger colour means a larger daily move. {newest ? 'Counts use delayed quotes with a previous close. ' : ''}Tap a company for details.</p>}
  </section>;
}

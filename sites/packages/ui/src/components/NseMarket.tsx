/* NSE market card (26 Dec 2026, owner: "connect ... with NSE MCP"). Indices, breadth, Nifty 50 movers and index valuation from
   NSE's own free MCP servers via /api/nse/market, labelled delayed 1–3 min. Information only: nothing here feeds a ledger. */
import { useEffect, useState } from 'react';
import './nse-live.css';
import { NSE_TAG, fmtNum, fmtPct, istStamp, nseMarket, toneOf } from '../nse-live.mjs';

type Row = { name: string; last: number | null; pct: number | null };
type Mover = { sym: string; ltp: number | null; pct: number | null };
type Market = {
  ok: boolean; live: boolean;
  indices: { ok: boolean; list?: Row[]; at?: string | null };
  movers: { ok: boolean; gainers?: Mover[]; losers?: Mover[] };
  breadth: { ok: boolean; date?: string | null; advances?: number | null; declines?: number | null; unchanged?: number | null; total?: number | null };
  valuation: { ok: boolean; index?: string; pe?: number | null; pe_pct?: number | null; pe_median?: number | null; pb?: number | null; dy?: number | null; from?: string | null };
};
const NAMES: Record<string, string> = { 'NIFTY 50': 'Nifty 50', 'NIFTY BANK': 'Bank Nifty', 'NIFTY NEXT 50': 'Nifty Next 50', 'NIFTY MIDCAP 100': 'Midcap 100', 'NIFTY SMLCAP 100': 'Smallcap 100', 'NIFTY 500': 'Nifty 500', 'INDIA VIX': 'India VIX' };
const ord = (n: number) => { n = Math.round(n); const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const monthYear = (d?: string | null) => (d ? new Date(d + 'T12:00:00+05:30').toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '');
const day = (d?: string | null) => (d ? new Date(d + 'T12:00:00+05:30').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) : '');

export function NseMarket({ title = 'NSE market now' }: { title?: string }) {
  const [m, setM] = useState<Market | null | 'failed'>(null);
  useEffect(() => {
    const c = new AbortController();
    const load = () => nseMarket(c.signal).then((j: Market | null) => setM(j && j.ok ? j : (prev) => (prev && prev !== 'failed' ? prev : 'failed')));
    load();
    const id = window.setInterval(() => { if (!document.hidden) load(); }, 120_000);
    return () => { c.abort(); window.clearInterval(id); };
  }, []);
  const ready = m && m !== 'failed' ? m : null;
  const b = ready?.breadth, total = b?.ok ? (b.advances ?? 0) + (b.declines ?? 0) + (b.unchanged ?? 0) : 0;
  const x = (n?: number | null) => (total ? (100 * (n ?? 0)) / total : 0);
  return (
    <section className="card nse-market" aria-labelledby="nse-h">
      <div className="card-head"><h2 id="nse-h">{title}</h2><span className="nse-k"><span className="nse-dot" aria-hidden="true"></span>{NSE_TAG}</span></div>
      {m === null && <p className="muted">Reading NSE…</p>}
      {m === 'failed' && <p className="muted">NSE did not answer just now. The rest of the page is unaffected.</p>}
      {ready?.indices.ok && !!ready.indices.list?.length && (
        <dl className="nse-ix">{ready.indices.list.map((r) => (
          <div key={r.name}><dt>{NAMES[r.name] ?? r.name}</dt><dd>{fmtNum(r.last)}<small data-tone={r.name === 'INDIA VIX' ? 'flat' : toneOf(r.pct ?? NaN)}>{fmtPct(r.pct ?? NaN)}</small></dd></div>
        ))}</dl>
      )}
      {b?.ok && total > 0 && (
        <div className="nse-breadth">
          <svg className="nse-bar" viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label={`${b.advances} rose, ${b.unchanged} unchanged, ${b.declines} fell`}>
            <rect className="nse-up" x="0" y="0" height="8" width={x(b.advances)} />
            <rect className="nse-flat" x={x(b.advances)} y="0" height="8" width={x(b.unchanged)} />
            <rect className="nse-down" x={x(b.advances) + x(b.unchanged)} y="0" height="8" width={x(b.declines)} />
          </svg>
          <p className="nse-sub"><span data-tone="up">{b.advances?.toLocaleString('en-IN')} rose</span> · <span data-tone="down">{b.declines?.toLocaleString('en-IN')} fell</span> · {b.unchanged?.toLocaleString('en-IN')} flat · all NSE shares, close of {day(b.date)}</p>
        </div>
      )}
      {ready?.movers.ok && (!!ready.movers.gainers?.length || !!ready.movers.losers?.length) && (
        <div className="nse-movers">
          {([['Nifty 50 up most', ready.movers.gainers], ['Nifty 50 down most', ready.movers.losers]] as const).map(([h, list]) => (
            <div key={h}><h3>{h}</h3><ol>{(list ?? []).slice(0, 5).map((x) => <li key={x.sym}><b>{x.sym}</b><span data-tone={toneOf(x.pct ?? NaN)}>{fmtPct(x.pct ?? NaN)}</span></li>)}</ol></div>
          ))}
        </div>
      )}
      {ready?.valuation.ok && ready.valuation.pe != null && (
        <p className="nse-sub">{ready.valuation.index} P/E {fmtNum(ready.valuation.pe)} ({ready.valuation.pe_pct != null ? `${ord(ready.valuation.pe_pct)} percentile` : 'percentile n/a'} since {monthYear(ready.valuation.from)}, median {fmtNum(ready.valuation.pe_median ?? NaN)}) · P/B {fmtNum(ready.valuation.pb ?? NaN)} · Dividend yield {fmtNum(ready.valuation.dy ?? NaN)}%</p>
      )}
      {ready && <p className="nse-foot">{ready.indices.at ? `NSE time ${istStamp(ready.indices.at)}. ` : ''}{ready.live ? 'Market open, refreshes every 2 minutes. ' : 'Market closed, last session shown. '}Information only, not for trading.</p>}
    </section>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { subscribeLive, type LiveState } from './live.ts';
import ScreenPrice from './ScreenPrice.tsx';
/** Compare two to four companies on the same measures. The list lives in the address (?s=TCS,INFY) so a comparison can be shared. The best
 *  figure in a row is marked only where "better" is unambiguous (higher returns on capital, lower debt, the screen's own highest
 *  published score); the basis is stated in the row itself, and where two or more companies share the best figure every one of
 *  them is marked and the tie is named. Prices, past returns, size and valuation ratios carry no marker: none has a single
 *  better direction, and a bigger past return is not a quality. */
type Data = { as_of: string | null; cols: string[]; rows: (string | number | null)[][] };
const ROWS: [string, string, number, ('hi' | 'lo' | null)][] = [
  ['price', 'Price, ₹', 2, null], ['r1m', '1 month, %', 1, null], ['r1y', '1 year, %', 1, null], ['mcap_cr', 'Market value, ₹ crore', 0, null],
  ['pe', 'Price to earnings', 1, null], ['pb', 'Price to book', 1, null], ['roce_med', 'Return on capital, %', 1, 'hi'], ['roe', 'Return on equity, %', 1, 'hi'],
  ['de', 'Debt to equity', 2, 'lo'], ['net_margin', 'Net margin, %', 1, 'hi'], ['rev_cagr', 'Revenue growth, % a year', 1, null], ['piotroski', 'Piotroski, of 9', 0, 'hi'],
  ['comp', 'Score', 1, 'hi'], ['q', 'Quality', 1, 'hi'], ['g', 'Growth', 1, 'hi'], ['v', 'Value', 1, 'hi'], ['tech', 'Trend', 1, 'hi'],
];
/* The basis for each marked row, printed in the row header so the marker never floats free of its rule. */
const BASIS: Record<string, string> = {
  roce_med: 'Higher is marked best', roe: 'Higher is marked best', de: 'Lower is marked best',
  net_margin: 'Higher is marked best', piotroski: 'Higher is marked best',
  comp: 'Highest published score is marked — a ranking, not a rating',
  q: 'Highest published part is marked', g: 'Highest published part is marked',
  v: 'Highest published part is marked', tech: 'Highest published part is marked',
};
const SCORE_ROWS = new Set(['comp', 'q', 'g', 'v', 'tech']);
const fmt = (v: unknown, dp: number) => (typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }).replace('-', '−') : '');
const slug = (s: string) => s.replace(/&/g, '_');
export default function Compare() {
  const [d, setD] = useState<Data | null>(null); const [err, setErr] = useState(false);
  const [list, setList] = useState<string[]>([]); const [q, setQ] = useState('');
  useEffect(() => { const s = new URLSearchParams(location.search).get('s'); if (s) setList(s.toUpperCase().split(',').filter(Boolean).slice(0, 4)); fetch('/data/compare.json').then((r) => (r.ok ? r.json() : Promise.reject())).then(setD, () => setErr(true)); }, []);
  const [live, setLive] = useState<LiveState | null>(null);
  const asOf = d?.as_of ?? null;
  useEffect(() => { if (!asOf || list.length < 2) return; return subscribeLive(setLive, asOf); }, [asOf, list.length]);
  const idx = useMemo(() => Object.fromEntries((d?.cols ?? []).map((c, i) => [c, i])), [d]);
  const by = useMemo(() => new Map((d?.rows ?? []).map((r) => [r[0] as string, r])), [d]);
  const save = (l: string[]) => { setList(l); const u = new URL(location.href); if (l.length) u.searchParams.set('s', l.join(',')); else u.searchParams.delete('s'); history.replaceState(null, '', u); };
  const hits = useMemo(() => { const t = q.trim().toUpperCase(); if (!t || !d) return []; return d.rows.filter((r) => !list.includes(r[0] as string) && (String(r[0]).startsWith(t) || String(r[1]).toUpperCase().includes(t))).slice(0, 6); }, [q, d, list]);
  const cos = list.map((s) => by.get(s)).filter((x): x is (string | number | null)[] => !!x);
  if (err) return <p className="panel pad">The comparison data could not be loaded. Try again in a moment.</p>;
  return (
    <div className="cmp">
      <div className="panel pad cmp-pick">
        <label htmlFor="cmp-q" className="t-small">Add a company ({list.length} of 4)</label>
        <input id="cmp-q" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or ticker" disabled={!d || list.length >= 4} autoComplete="off" />
        {hits.length > 0 && <ul className="cmp-hits" role="list">{hits.map((r) => <li key={r[0] as string}><button type="button" onClick={() => { save([...list, r[0] as string]); setQ(''); }}><b>{r[0]}</b> {r[1]}</button></li>)}</ul>}
        {list.length > 0 && <p className="cmp-chips">{list.map((s) => <button key={s} type="button" className="chip" onClick={() => save(list.filter((x) => x !== s))} aria-label={`Remove ${s}`}>{s} ✕</button>)}</p>}
      </div>
      {cos.length < 2 ? <p className="panel pad">{d ? 'Add at least two companies to compare them.' : 'Loading the companies…'}</p> :
        <div className="panel table-box" tabIndex={0}><table className="tbl cmp-t">
          <thead><tr><th scope="col">Measure</th>{cos.map((c) => <th key={c[0] as string} scope="col" className="r"><a href={`/company/${slug(c[0] as string)}/`}>{c[0]}</a><small className="asof">{c[2] ?? ''}</small></th>)}</tr></thead>
          <tbody>{ROWS.map(([k, l, dp, better]) => { const priceDay = (row: (string | number | null)[]) => { const d = row[idx.price_as_of]; return typeof d === 'string' ? d : null; }; const vals = cos.map((c) => c[idx[k]] as number | null); const ok = vals.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)); const best = better && ok.length > 1 ? (better === 'hi' ? Math.max(...ok) : Math.min(...ok)) : null; const winners = best == null ? 0 : vals.filter((v) => v === best).length; const tied = winners > 1; const tag = SCORE_ROWS.has(k) ? 'Highest' : 'Best'; return <tr key={k}><th scope="row">{l}{BASIS[k] && <small className="asof cmp-basis">{BASIS[k]}</small>}</th>{vals.map((v, i) => <td key={i} className={`r${best != null && v === best ? ' best' : ''}`}>{k === 'price' ? <ScreenPrice price={live?.quotes.get(String(cos[i][0]))?.px ?? v} quote={live?.quotes.get(String(cos[i][0]))} close={priceDay(cos[i])} /> : (typeof v === 'number' && Number.isFinite(v) ? <>{fmt(v, dp)}{best != null && v === best && <span className="cmp-tag">{tied ? `${tag} · tied` : tag}</span>}</> : <span className="empty-cell">Not published</span>)}</td>)}</tr>; })}</tbody>
        </table><p className="asof pad-x">{d?.as_of ? <>Snapshot published for {d.as_of}.</> : <>The snapshot’s date was not published.</>} Each price has its own source date or delayed-quote timestamp; a measure the screen did not publish is named Not published, never filled in. A marker names the best published figure in its row, on the basis stated in the row: the higher return on capital, equity, margin and Piotroski, the lower debt, and the highest published score and score parts. Where two or more companies share the best figure, each is marked and the tie is named. Prices, past returns, market value and the valuation ratios are never marked — none of them has a single better direction.</p></div>}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { subscribe, type Quote } from './quotes.ts';

/** The cover's ticker: index, rupee and gold quotes. A price that changes glows once in its direction's colour (600 ms). Missing quotes are left out. */
const IDS = ['nifty', 'sensex', 'banknifty', 'vix', 'usdinr', 'gold'] as const;
const NAME: Record<string, string> = { nifty: 'Nifty 50', sensex: 'Sensex', banknifty: 'Nifty Bank', vix: 'India VIX', usdinr: 'USD/INR', gold: 'Gold, US$' };
const fmt = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sgn = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;

function Item({ q }: { q: Quote }) {
  const prev = useRef(q.price); const [d, setD] = useState<string | undefined>();
  useEffect(() => { if (prev.current != null && q.price != null && q.price !== prev.current) { setD(q.price > prev.current ? 'up' : 'down'); const t = window.setTimeout(() => setD(undefined), 600); prev.current = q.price; return () => window.clearTimeout(t); } prev.current = q.price; return undefined; }, [q.price]);
  const c = q.pct ?? null;
  return <li><span className="n">{NAME[q.id]}</span><span className="p glow" data-dir={d}>{q.prefix}{fmt(q.price as number)}</span>{c != null && <span className={c > 0 ? 'up' : c < 0 ? 'down' : 'flat'}>{c > 0 ? '▲ ' : c < 0 ? '▼ ' : ''}{sgn(c)}</span>}</li>;
}
export default function Ticker() {
  const [qs, setQs] = useState<Quote[] | null>(null);
  useEffect(() => subscribe(setQs), []);
  const items = IDS.map((id) => qs?.find((q) => q.id === id)).filter((q): q is Quote => !!q && typeof q.price === 'number');
  return <ul className="ticker" aria-label="Index, rupee and gold quotes" tabIndex={0}>{items.map((q) => <Item key={q.id} q={q} />)}</ul>;
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { companyPivots } from '../lib/company-pivots.ts';
import type { ChartFeed } from '../lib/chart-periods.ts';
import { longDate } from '../lib/format.ts';
import { useLiveQuote } from './useLiveQuote.ts';
import { quoteStamp, type Live } from './live.ts';
import { clearPriceGlow, glowPrice } from '@askakshay/ui/nse-quotes';
import '../styles/company-price-strip.css';

export type PriceFacts = { price?: number | null; high?: number | null; low?: number | null; ma200?: number | null; asOf?: string | null; flagged?: boolean };
function money(v: number | null | undefined) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0
    ? '₹' + v.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2}) : 'Not published';
}

export default function CompanyPriceStrip({sym, facts, snapshotDay, chart, loadError}: {sym:string; facts:PriceFacts; snapshotDay:string|null; chart:ChartFeed|null; loadError:boolean}) {
  const {quote,afterHours}=useLiveQuote(sym,facts.price??null,facts.asOf,facts.flagged);
  const [clock,setClock] = useState(0);
  const priceRef=useRef<HTMLElement>(null), lastQuote=useRef<Live|null>(null);
  useEffect(()=>{
    const prior=lastQuote.current, el=priceRef.current;
    if(el){
      if(quote && prior && quote.t>prior.t && quoteStamp(quote.t).split(',')[0]===quoteStamp(prior.t).split(',')[0]) glowPrice(el,prior.px,quote.px);
      else if(!quote || !prior) clearPriceGlow(el);
    }
    lastQuote.current=quote;
  },[quote]);
  useEffect(() => {
    const tick = () => setClock(Date.now());
    tick(); const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  // Delayed ticks update the first figure only; both moving-average and pivot bases stay explicitly dated.
  const pivot = useMemo(() => chart && clock ? companyPivots(chart,snapshotDay,Date.now()) : null, [chart, snapshotDay, clock]);
  const levels = pivot?.status === 'ready' ? pivot.levels : null;
  const pivotNote = pivot?.status === 'ready' ? `Pivots: ${longDate(pivot.day)} completed session, Yahoo Finance (unofficial).`
    : pivot?.status === 'stale' ? `Pivots unavailable: no verified completed bar for ${longDate(pivot.expected)}.${pivot.day && pivot.day < pivot.expected ? ` Last available: ${longDate(pivot.day)}.` : ''}`
    : pivot?.status === 'incomplete' ? `Pivots unavailable: the ${longDate(pivot.expected)} completed bar is missing valid OHLC.`
    : pivot?.status === 'unverified' ? 'Pivots unavailable: the completed daily observation could not be verified.'
    : loadError ? 'Pivots unavailable: price history could not load.' : chart ? 'Pivots unavailable without a verified daily bar.' : 'Pivots wait for completed daily history.';
  const market = [
    ['high52','52W high',facts.high], ['low52','52W low',facts.low], ['ma200','200-day MA',facts.ma200],
  ] as const;
  const pivots = [['s1','S1','Support 1'],['r1','R1','Resistance 1'],['s2','S2','Support 2'],['r2','R2','Resistance 2']] as const;
  return <section className="panel company-price-strip" data-sym={sym} aria-label="Price and reference levels">
    <dl className="co-price-facts">
      <div data-price-fact="current"><dt>{quote ? (afterHours?'Last trade':'Delayed trade') : 'Screen price'}</dt><dd ref={priceRef} data-price-pulse>{money(quote?.px ?? (facts.asOf ? facts.price : null))}</dd></div>
      {market.map(([key,label,value]) => <div data-price-fact={key} key={key}><dt>{label}</dt><dd>{money(facts.asOf ? value : null)}</dd></div>)}
      {pivots.map(([key,label,word]) => <div data-price-fact={key} key={key}><dt><abbr title={word}>{label}</abbr></dt><dd>{money(levels?.[key])}</dd></div>)}
    </dl>
    <div className="co-price-basis asof">
      <p>{quote ? `${afterHours?'Delayed last trade':'Delayed trade'} · ${quoteStamp(quote.t)}.` : facts.asOf ? `Screen price · ${longDate(facts.asOf)}${facts.flagged ? ' (flagged stale)' : ''}.` : 'Screen price date not supplied.'}
        {' '}52W range &amp; 200-day MA: {facts.asOf ? `screen · ${longDate(facts.asOf)}.` : 'screen date not supplied.'}</p>
      <p data-pivot-basis aria-live="polite">{pivotNote}</p>
      <details><summary>About S1, R1, S2 and R2</summary><p>Classic daily pivots use the high (H), low (L) and close (C) of the previous completed session, not today’s delayed trade. Pivot P = (H + L + C) ÷ 3. S1 = 2P − H; R1 = 2P − L; S2 = P − (H − L); R2 = P + (H − L). These are reference levels, not price forecasts or trade targets.</p></details>
    </div>
  </section>;
}

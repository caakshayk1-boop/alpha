import { useEffect, useRef } from 'react';
import { clearPriceGlow, glowPrice } from '@askakshay/ui/nse-quotes';
import { quoteStamp, type Live } from './live.ts';
import { screenPriceBasis, quoteIsScreenPrice } from '../lib/screener-price.ts';
export default function ScreenPrice({ price, quote: rawQuote, close, editionDay, flagged=false, afterHours=false }: { price: number | null; quote?: Live; close?: string | null; editionDay?: string | null; flagged?: boolean; afterHours?:boolean }) {
  /* A quote printing the screen price is the same figure: it keeps the published basis (A5). */
  const quote = quoteIsScreenPrice(rawQuote, price) ? undefined : rawQuote;
  const ref = useRef<HTMLSpanElement>(null), last = useRef<{px:number; basis:string}|null>(null);
  const basis=quote ? (afterHours?'last:':'delay:')+quoteStamp(quote.t).split(',')[0] : '';
  useEffect(() => {
    if (ref.current) {
      if (quote && last.current?.basis===basis) glowPrice(ref.current,last.current.px,quote.px);
      else clearPriceGlow(ref.current);
    }
    last.current=quote?{px:quote.px,basis}:null;
  }, [quote?.px,basis]);
  const px=quote?.px??price;
  /* No published price and no quote: a named absence, with its reason on the basis line — the screen
     carries no price for this company in this edition (Wave 4B). */
  if (px == null) return <><span className="empty-cell" data-price-basis="missing">No price published</span> <small className="asof">Not carried in this edition</small></>;
  return <><span ref={ref} data-price-pulse data-price-basis={quote?(afterHours?'last-trade':'delayed'):'published'}>{px.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    {quote ? <small className="asof">{afterHours?'Delayed last trade':'Delayed'} · {quoteStamp(quote.t)}</small> : price != null ? <small className="asof">{screenPriceBasis(close, editionDay, flagged)}</small> : null}</>;
}

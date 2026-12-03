import { useEffect, useRef } from 'react';
import { clearPriceGlow, glowPrice } from '@askakshay/ui/nse-quotes';
import { quoteStamp, type Live } from './live.ts';
import { longDate } from '../lib/format.ts';
export default function ScreenPrice({ price, quote, close, editionDay, flagged=false, afterHours=false }: { price: number | null; quote?: Live; close?: string | null; editionDay?: string | null; flagged?: boolean; afterHours?:boolean }) {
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
  return <><span ref={ref} data-price-pulse data-price-basis={quote?(afterHours?'last-trade':'delayed'):'published'}>{px == null ? '—' : px.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    {quote ? <small className="asof">{afterHours?'Delayed last trade':'Delayed'} · {quoteStamp(quote.t)}</small> : price != null ? <small className="asof">{close ? `${flagged ? 'Flagged stale screen price' : editionDay && close < editionDay ? 'Earlier screen price' : 'Published screen price'} · ${longDate(close)}` : "Screen price · date not published"}</small> : null}</>;
}

import { useEffect, useRef } from 'react';
import { glowPrice } from '@askakshay/ui/nse-quotes';
import { quoteStamp, type Live } from './live.ts';
import { longDate } from '../lib/format.ts';
export default function ScreenPrice({ price, quote, close }: { price: number | null; quote?: Live; close?: string | null }) {
  const ref = useRef<HTMLSpanElement>(null), last = useRef<number | null>(null);
  useEffect(() => {
    if (quote && ref.current) glowPrice(ref.current, last.current, quote.px);
    last.current = quote?.px ?? null;
  }, [quote?.px]);
  return <><span ref={ref} data-price-pulse>{price == null ? '—' : price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    {quote ? <small className="asof">Delayed · {quoteStamp(quote.t)}</small> : price != null ? <small className="asof">{close ? `Screen price · ${longDate(close)}` : "Screen price · date not published"}</small> : null}</>;
}

import { useEffect, useRef } from 'react';
import { clearPriceGlow, glowPrice } from '@askakshay/ui/nse-quotes';
import type { Quote } from './quotes.ts';

export function useQuoteGlow(q: Quote) {
  const ref = useRef<HTMLSpanElement>(null);
  const prior = useRef<{id: string; at: number | null; price: number | null} | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const before = prior.current;
    const at = Number.isFinite(q.at) && q.at! > 0 ? q.at! : null;
    if (before?.id === q.id && before.at != null && at != null && at >= before.at)
      glowPrice(el, before.price, q.price);
    else clearPriceGlow(el);
    prior.current = {id:q.id, at, price:q.price};
  }, [q.id, q.at, q.price]);
  return ref;
}

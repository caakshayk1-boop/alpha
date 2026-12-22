import { useEffect, useState } from 'react';
import { subscribeScreenQuotes, type Live, type LiveState } from './live.ts';
import { currentPrice } from '../lib/screener-price.ts';

export function usePriceState(enabled=true) {
  const [state,set]=useState<LiveState|null>(null);
  useEffect(()=>{ if (enabled) return subscribeScreenQuotes(set); set(null); },[enabled]);
  return enabled ? state : null;
}
export function priceFor(state:LiveState|null,sym:string,price:number|null,day?:string|null,flagged=false) {
  return currentPrice(state?.quotes.get(sym),price,day,state?.markSession,flagged,state?.phase==='closed');
}
export function useLiveQuote(sym:string,price:number|null=null,day?:string|null,flagged=false): { quote:Live|null; afterHours:boolean } {
  const state=usePriceState();
  return {quote:priceFor(state,sym,price,day,flagged)??null,afterHours:state?.phase==='closed'};
}

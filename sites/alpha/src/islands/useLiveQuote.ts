import { useEffect, useState } from 'react';
import { subscribeScreenQuotes, type Live, type LiveState } from './live.ts';

/** One company's delayed quote, from the same channel the Catalogue's prices use (the Worker's /api/live):
    during the session it is the delayed trade; after the close it is the last trade near the close, and the
    caller labels it so. Null until — and unless — the feed carries this symbol for the current session; the
    caller then keeps the dated published screen price. A quote is never back-filled from an older session. */
export function useLiveQuote(sym: string): { quote: Live | null; afterHours: boolean } {
  const [state, setState] = useState<{ quote: Live | null; afterHours: boolean }>({ quote: null, afterHours: false });
  useEffect(() => subscribeScreenQuotes((s: LiveState) => setState({
    quote: s.quotes.get(sym) ?? null,
    afterHours: s.phase === 'closed',
  })), [sym]);
  return state;
}

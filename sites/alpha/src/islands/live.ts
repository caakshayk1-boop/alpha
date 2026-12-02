/** Delayed same-session equity snapshots, shared by the static page and React islands. */
import { jsonQuote, quoteChannel, EQUITY_REFRESH_MS, istTime, quoteStamp, phaseNote } from '@askakshay/ui/nse-quotes';
export { istTime, quoteStamp, phaseNote };
export interface Live { px: number; prev: number | null; t: number; pct: number | null }
export interface LiveState { quotes: Map<string, Live>; at: number | null; open: boolean; fresh: boolean; phase: 'continuous' | 'auction' | 'closed'; session: string; markSession?: string }
const loadQuotes=async () => {
  const parts = await Promise.all([0, 1].map(i => jsonQuote('/api/live?part=' + i)));
  return parts.flatMap(p => Object.entries(p?.quotes ?? {}));
};
const subscribe=quoteChannel(loadQuotes,EQUITY_REFRESH_MS);
const screens=quoteChannel(loadQuotes,EQUITY_REFRESH_MS,{closePreview:true});
export function subscribeScreenQuotes(read:(state:LiveState)=>void) {return screens(read);}

export function subscribeLive(read: (state: LiveState) => void, screenAsOf: string | null) {
  return subscribe((state: LiveState) => read(screenAsOf && state.session <= screenAsOf
    ? { ...state, quotes: new Map(), at: null, fresh: false } : state));
}

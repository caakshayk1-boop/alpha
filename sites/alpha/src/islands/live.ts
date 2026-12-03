/** Delayed same-session equity snapshots, shared by the static page and React islands. */
import { jsonQuote, quoteChannel, EQUITY_REFRESH_MS, istTime, quoteStamp, phaseNote } from '@askakshay/ui/nse-quotes';
export { istTime, quoteStamp, phaseNote };
export interface Live { px: number; prev: number | null; t: number; pct: number | null }
export interface LiveState { quotes: Map<string, Live>; at: number | null; open: boolean; fresh: boolean; phase: 'continuous' | 'auction' | 'closed'; session: string; markSession?: string; checkedAt?: number }
const loadQuotes=async () => {
  const parts = await Promise.all([0, 1].map(i => jsonQuote('/api/live?part=' + i)));
  return parts.flatMap(p => Object.entries(p?.quotes ?? {}));
};
const subscribe=quoteChannel(loadQuotes,EQUITY_REFRESH_MS);
// Map-only checks are cache-respecting: an older response retains its actual trade timestamp.
export const HEATMAP_REFRESH_MS = 15_000;
let mapCheckedAt: number | undefined;
const mapQuotes=quoteChannel(async()=>{
  try { return await loadQuotes(); }
  finally { mapCheckedAt=Date.now(); }
},HEATMAP_REFRESH_MS);
export function subscribeHeatMap(read: (state:LiveState)=>void, screenAsOf:string|null) {
  return mapQuotes((state:LiveState)=>{
    const datedFirst=screenAsOf && state.session<=screenAsOf;
    read({...state,...(datedFirst?{quotes:new Map(),at:null,fresh:false}:{}),checkedAt:mapCheckedAt});
  });
}

const screens=quoteChannel(loadQuotes,EQUITY_REFRESH_MS,{closePreview:true});
export function subscribeScreenQuotes(read:(state:LiveState)=>void) {return screens(read);}

export function subscribeLive(read: (state: LiveState) => void, screenAsOf: string | null) {
  return subscribe((state: LiveState) => read(screenAsOf && state.session <= screenAsOf
    ? { ...state, quotes: new Map(), at: null, fresh: false } : state));
}

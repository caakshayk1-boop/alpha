/** Delayed same-session equity snapshots, shared by the static page and React islands. */
import { visibleSymbols } from '@askakshay/ui/tick-stream';
import { jsonQuote, quoteChannel, EQUITY_REFRESH_MS, istTime, quoteStamp, phaseNote } from '@askakshay/ui/nse-quotes';
export { istTime, quoteStamp, phaseNote };
export interface Live { px: number; prev: number | null; t: number; pct: number | null }
export interface LiveState { quotes: Map<string, Live>; at: number | null; open: boolean; fresh: boolean; phase: 'continuous' | 'auction' | 'closed'; session: string; markSession?: string; checkedAt?: number; received?: number; pushed?: boolean }
let inFlight: Promise<[string, unknown][]> | undefined;
async function snapshot() {
  const parts = await Promise.all([0, 1].map(i => jsonQuote('/api/live?part=' + i)));
  return parts.flatMap(p => Object.entries(p?.quotes ?? {}));
}
function loadQuotes() {
  // Multiple islands on the same page share both halves of the same request.
  return inFlight ??= snapshot().finally(() => { inFlight = undefined; });
}
const subscribe=quoteChannel(loadQuotes,EQUITY_REFRESH_MS,{stream:visibleSymbols});
export const HEATMAP_REFRESH_MS = EQUITY_REFRESH_MS;
export function subscribeHeatMap(read: (state:LiveState)=>void, screenAsOf:string|null) {
  return subscribeLive(read, screenAsOf);
}

const screens=quoteChannel(loadQuotes,EQUITY_REFRESH_MS,{closePreview:true,stream:visibleSymbols});
export function subscribeScreenQuotes(read:(state:LiveState)=>void) {return screens(read);}

export function subscribeLive(read: (state: LiveState) => void, screenAsOf: string | null) {
  return subscribe((state: LiveState) => read(screenAsOf && state.session <= screenAsOf
    ? { ...state, quotes: new Map(), at: null, fresh: false } : state));
}

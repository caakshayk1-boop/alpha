/** Every dataset behind Rulebook, the market day it describes and how often it moves (27 Nov 2026; one function since 28 Nov so
 *  /status/ and /data/freshness.json cannot disagree). Dates are written at build time. Missing stays null. */
import { ledger, editions } from './data.ts'; import { feedAvailable, loadFeed } from './feed.ts'; import { dmy } from './view.ts';

export interface StatusRow { id: 'feed' | 'ledger' | 'edition' | 'screens'; name: string; asOf: string | null; cadence: 'daily' | 'weekly'; what: string; note: string }
export function statusRows(): StatusRow[] {
  const L = ledger(), F = feedAvailable() ? loadFeed() : null, eds = editions();
  return [
    { id: 'feed', name: 'Daily feed', asOf: F?.asOf ?? null, cadence: 'daily', what: 'The prices, scores and screen results every page reads. Built each evening.', note: F?.builtOn ? `Built ${dmy(F.builtOn)}` : '' },
    { id: 'ledger', name: 'Paper ledger', asOf: L.as_of, cadence: 'daily', what: 'The entries, their prices and the book. A close needs the Nifty 500 benchmark and sufficient same-session stock prices. Verified NSE closing bars can fill gaps where the prior price basis matches. If checks fail, this date stays at the last published close.', note: '' },
    { id: 'edition', name: 'Daily edition', asOf: eds.at(-1)?.date ?? null, cadence: 'daily', what: 'The breakout observations and the market breadth written after each trading day. Written once, never edited.', note: '' },
    { id: 'screens', name: 'Weekly screens', asOf: L.runs.map((r) => r.run_date).sort().at(-1) ?? null, cadence: 'weekly', what: 'The four screens are run once a week and choose the entries.', note: '' },
  ];
}

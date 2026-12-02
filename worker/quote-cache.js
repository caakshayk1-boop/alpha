import { quoteClock } from '../sites/packages/ui/src/nse-quotes.mjs';
import { istClock } from '../apps/tripwire/src/calendar.ts';

/** Partition by market phase so a pre-open miss can never occupy the opening key. */
export function equityQuoteCache(now, newest = 0) {
  const { session, phase } = quoteClock(now);
  const active = phase !== 'closed';
  const tradeMs = newest * 1000;
  const sameSession = Number.isFinite(tradeMs) && tradeMs > 0 && now >= tradeMs
    && now - tradeMs < 30 * 60_000 && istClock(tradeMs).day === session;
  return {
    key: session + '/' + phase,
    // Keep normal market traffic within the existing edge budget, even when opening prints are late.
    browserSeconds: active || sameSession ? 30 : 300,
    edgeSeconds: active || sameSession ? 60 : 600,
  };
}

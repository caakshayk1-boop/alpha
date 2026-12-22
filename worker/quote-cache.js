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
    active, key: session + '/' + phase,
    // Short shared cache for the active session. The browser must revalidate even at the open.
    browserSeconds: 0,
    edgeSeconds: active ? 10 : sameSession ? 30 : 600,
  };
}

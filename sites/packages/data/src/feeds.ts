/** Where the family's data comes from, and how a feed is read. The upstream engines (the trading-dashboard and signal repositories) publish
 *  these files; this package reads them at build time and derives everything a page needs, so a page never parses the 2.5 MB screen. */
export const RAW = 'https://raw.githubusercontent.com/caakshayk1-boop/trading-dashboard/main/docs';
export const SIGNAL_RAW = 'https://raw.githubusercontent.com/caakshayk1-boop/signal/main/public';
export const FEEDS = {
  screen: `${RAW}/screen.json`,
  'screen-detail': `${RAW}/screen-detail.json`,
  pulse: `${RAW}/pulse.json`,
  regime: `${RAW}/regime.json`,
  barometer: `${RAW}/barometer.json`,
  ipo: `${RAW}/ipo.json`,
  news: `${RAW}/news.json`,
  funds: `${RAW}/funds.json`,
  weekly_reads: `${RAW}/weekly_reads.json`,
  seasonality: `${RAW}/seasonality.json`,
  swot: `${RAW}/swot.json`,
  institutional: `${SIGNAL_RAW}/institutional.json`,
  'data-health': `${RAW}/data-health.json`,
} as const;
export type FeedName = keyof typeof FEEDS;

/** Python's json writer emits NaN for a missing float; JSON has no NaN. A missing figure becomes null, never 0. */
export const parseFeed = <T>(text: string): T => JSON.parse(text.replace(/\bNaN\b/g, 'null')) as T;

export async function readFeed<T>(name: FeedName, timeoutMs = 60000): Promise<T> {
  const r = await fetch(FEEDS[name], { signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`${name} answered ${r.status}`);
  return parseFeed<T>(await r.text());
}

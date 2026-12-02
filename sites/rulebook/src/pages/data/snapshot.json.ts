import { loadFeed } from '@rb/feed.ts';
import { closeFeedView } from '@rb/closefeed.ts';
import { ledger } from '@rb/data.ts';

export function GET() {
  const feed = loadFeed(), book = ledger();
  const { counted, advancing, declining, above200_count, above200_eligible, above200 } = feed.meta.breadth;
  const exact = closeFeedView(feed), b = exact.feed.meta.breadth;
  return Response.json({
    schema: 'rulebook-snapshot/1',
    close: feed.asOf, built: feed.builtOn, tracked: feed.rows.length,
    // Keep the established values; old clients use this all-row view of the upstream screen.
    breadth: { source: 'daily screen rows', basis: 'latest available row prices, including earlier sessions', counted, advancing, declining,
      unchanged: counted - advancing - declining, above200_count, above200_eligible, above200_percent: above200 },
    // Use this object for a single-session read. Missing measurements stay null, not zero.
    close_breadth: { asOf: feed.asOf, source: 'positive prices whose row last_date matches close', tracked: exact.total,
      priced_on_close: exact.sameDate, excluded: exact.total - exact.sameDate, counted: exact.comparable,
      advancing: b.advancing, declining: b.declining, unchanged: exact.comparable ? exact.comparable - b.advancing - b.declining : null,
      above200_count: b.above200_count, above200_eligible: b.above200_eligible, above200_percent: b.above200 },
    ledger: { date: book.as_of, schema: book.schema, charges: book.config.charges_version },
    screens: book.screens.map(screen => ({ id: screen.id, version: screen.version,
      latestRun: book.runs.filter(run => run.screen_id === screen.id).at(-1)?.run_date ?? null }))
  });
}

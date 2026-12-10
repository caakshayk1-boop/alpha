/* Alpha's one nav list (9 Dec 2026): the home's tabs and its "More" list, read by the home (HubApp.tsx) and by the
   frame every other page wears (layouts/Shell.astro), so the two can never drift apart. */
export type Tab = 'today' | 'markets' | 'watch' | 'trips' | 'rules';
export const TABS: { id: Tab; label: string; title: string }[] = [
  { id: 'today', label: 'Today', title: 'Today' },
  { id: 'markets', label: 'Markets', title: 'Markets' },
  { id: 'watch', label: 'My Names', title: 'My Names' },
  { id: 'trips', label: 'Trips', title: 'Trips' },
  { id: 'rules', label: 'Rules', title: 'Rulebook' },
];
/* Every deep page of Alpha stays one tap away (IPOs and funds are left out by the owner's choice). */
export const MORE: { href: string; label: string; note: string }[] = [
  { href: '/research/', label: 'Explore', note: 'Research a company, a sector or a theme' },
  { href: '/screen/', label: 'Full screen', note: 'Every column, saved screens, export' },
  { href: '/compare/', label: 'Compare', note: 'Two to four companies side by side' },
  { href: '/map/', label: 'Heat map', note: 'The whole market by size and move' },
  { href: '/flows/', label: 'Flows', note: 'What foreign and domestic funds did' },
  { href: '/rotation/', label: 'Rotation', note: 'Which sectors are gaining strength' },
  { href: '/calendar/', label: 'Calendar', note: 'Results dates ahead' },
  { href: '/news/', label: 'News desk', note: 'Every story, with gaps shown' },
  { href: '/reads/', label: 'Reads', note: 'Weekly spotlights and studies' },
  { href: '/desk/', label: 'Your desk', note: 'Notes, journal, checkpoints' },
  { href: '/review/', label: 'Review', note: 'What changed on your names' },
  { href: '/tools/', label: 'Tools', note: 'Calculators' },
  { href: '/overview/', label: 'Market desk', note: 'The full-page market overview' },
  { href: '/status/', label: 'Data status', note: 'How fresh every feed is' },
  { href: '/about/', label: 'How Alpha works', note: 'Method, sources, limits' },
  { href: '/privacy/', label: 'Privacy', note: 'What is kept, and where' },
];
/* Where each tab lives, as a link from any other page: the home opens the tab named in its hash. */
export const TAB_HREF = (id: Tab) => (id === 'today' ? '/' : `/#${id}`);
/* The tab a page belongs to, so the tab bar can light it: market pages sit under Markets, your own pages under Watch. */
const UNDER: [string, Tab][] = [['/markets/', 'markets'], ['/overview/', 'markets'], ['/map/', 'markets'], ['/flows/', 'markets'], ['/rotation/', 'markets'],
  ['/news/', 'today'], ['/brief/', 'today'], ['/calendar/', 'today'], ['/desk/', 'watch'], ['/watchlist/', 'watch'], ['/review/', 'watch']];
export const tabOf = (path: string): Tab | undefined => UNDER.find(([p]) => path.startsWith(p))?.[1];
/* The app's one main action (9 Dec 2026, after WishVolt's "Check a purchase"): the raised centre button of the phone
   tab bar, the bright card on the home and the pill under the rail's tabs all open it. */
export const ACTION = { href: '/company/', label: 'Find', title: 'Look up a company', note: 'Any screened company, its scores and chart', icon: 'search' } as const;

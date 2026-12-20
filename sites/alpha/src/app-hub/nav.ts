/* Alpha's one nav list: the home's tabs and its "More" list, read by the home (HubApp.tsx) and by the frame every other page
   wears (layouts/Shell.astro), so the two can never drift apart.
   20 Dec 2026 (owner: four apps that each say plainly what they are for): Alpha is the research notebook for 1,000 Indian
   companies. Five tabs: Home (search first, the week's study, your names), Companies (the screen, the board, compare), Markets
   (indices, sectors, the heat map, rotation, flows, funds, results dates), Reads (studies, the brief, news) and Desk (your
   names, trips, notes and review). The Trips and Rules tabs leave: Tripwire and the Rulebook are apps of their own. */
export type Tab = 'today' | 'companies' | 'markets' | 'reads' | 'watch';
export const TABS: { id: Tab; label: string; title: string }[] = [
  { id: 'today', label: 'Home', title: 'Home' },
  { id: 'companies', label: 'Companies', title: 'Companies' },
  { id: 'markets', label: 'Markets', title: 'Markets' },
  { id: 'reads', label: 'Reads', title: 'Reads' },
  { id: 'watch', label: 'Desk', title: 'Your desk' },
];
/* Every deep page of Alpha stays one tap away (IPOs and funds are left out by the owner's choice). */
export const MORE: { href: string; label: string; note: string }[] = [
  { href: '/screen/', label: 'Full screen', note: 'Every column, saved screens, export' },
  { href: '/board/', label: 'The board', note: 'The twenty highest scores' },
  { href: '/compare/', label: 'Compare', note: 'Two to four companies side by side' },
  { href: '/map/', label: 'Heat map', note: 'The whole market by size and move' },
  { href: '/rotation/', label: 'Rotation', note: 'Which sectors are gaining strength' },
  { href: '/flows/', label: 'Flows', note: 'What foreign and domestic funds did' },
  { href: '/calendar/', label: 'Calendar', note: 'Results dates ahead' },
  { href: '/reads/', label: 'Reads', note: 'Weekly spotlights and studies' },
  { href: '/brief/', label: 'The brief', note: "The edition's market brief" },
  { href: '/news/', label: 'News desk', note: 'Every story, with gaps shown' },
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
/* The tab a page belongs to, so the tab bar can light it. */
const UNDER: [string, Tab][] = [['/screen/', 'companies'], ['/board/', 'companies'], ['/compare/', 'companies'], ['/company/', 'companies'], ['/research/', 'companies'],
  ['/markets/', 'markets'], ['/overview/', 'markets'], ['/map/', 'markets'], ['/flows/', 'markets'], ['/rotation/', 'markets'], ['/funds/', 'markets'], ['/calendar/', 'markets'],
  ['/reads/', 'reads'], ['/brief/', 'reads'], ['/news/', 'reads'],
  ['/desk/', 'watch'], ['/watchlist/', 'watch'], ['/review/', 'watch'], ['/tools/', 'watch']];
export const tabOf = (path: string): Tab | undefined => UNDER.find(([p]) => path.startsWith(p))?.[1];
/* The raised Find button is retired (20 Dec 2026): search is the home's first line and every header's button. Kept for the wide rail. */
export const ACTION = { href: '/company/', label: 'Find', title: 'Look up a company', note: 'Any screened company, its scores and chart', icon: 'search' } as const;

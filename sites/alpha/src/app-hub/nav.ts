/* Alpha's one nav list: the home's tabs and its "More" list, read by the home (HubApp.tsx) and by the frame every other page
   wears (layouts/Shell.astro), so the two can never drift apart.
   20 Dec 2026 (owner: four apps that each say plainly what they are for): Alpha is the research notebook for 1,000 Indian
   companies. Five tabs: Home (search first, the week's study, your names), Companies (the screen, the board, compare), Markets
   (indices, sectors, the heat map, rotation, flows, funds, results dates), Reads (studies, the brief, news) and Desk (your
   names, trips, notes and review). The Trips and Rules tabs leave: Tripwire and the Rulebook are apps of their own.
   21 Dec 2026 (owner: "everything should have a purpose"): the Markets tab leaves. Indices, sectors, movers, the heat map,
   rotation, flows, the brief and news are Radar's job, and their old addresses redirect there (public/_redirects). Results
   dates and funds are about companies, so they sit under Companies. */
export type Tab = 'today' | 'companies' | 'reads' | 'watch';
export const TABS: { id: Tab; label: string; title: string }[] = [
  { id: 'today', label: 'Home', title: 'Home' },
  { id: 'companies', label: 'Companies', title: 'Companies' },
  { id: 'reads', label: 'Reads', title: 'Reads' },
  { id: 'watch', label: 'Desk', title: 'Your desk' },
];
/* Every deep page of Alpha stays one tap away (IPOs and funds are left out by the owner's choice). */
export const MORE: { href: string; label: string; note: string }[] = [
  { href: '/screen/', label: 'Full screen', note: 'Every column, saved screens, export' },
  { href: '/compare/', label: 'Compare', note: 'Two to four companies side by side' },
  { href: '/calendar/', label: 'Calendar', note: 'Results dates ahead' },
  { href: '/reads/', label: 'Reads', note: 'Weekly spotlights and studies' },
  { href: 'https://radar.askakshay.com/', label: 'The market, in Radar', note: 'Indices, sectors, movers, the brief and news' },
  { href: '/desk/', label: 'Your desk', note: 'Notes, journal, checkpoints' },
  { href: '/review/', label: 'Review', note: 'What changed on your names' },
  { href: '/tools/', label: 'Tools', note: 'Calculators' },
  { href: '/status/', label: 'Data status', note: 'How fresh every feed is' },
  { href: '/about/', label: 'How Alpha works', note: 'Method, sources, limits' },
  { href: '/privacy/', label: 'Privacy', note: 'What is kept, and where' },
];
/* Where each tab lives, as a link from any other page: the home opens the tab named in its hash. */
export const TAB_HREF = (id: Tab) => (id === 'today' ? '/' : `/#${id}`);
/* The tab a page belongs to, so the tab bar can light it. */
const UNDER: [string, Tab][] = [['/screen/', 'companies'], ['/compare/', 'companies'], ['/company/', 'companies'], ['/research/', 'companies'],
  ['/funds/', 'companies'], ['/calendar/', 'companies'],
  ['/reads/', 'reads'],
  ['/desk/', 'watch'], ['/watchlist/', 'watch'], ['/review/', 'watch'], ['/tools/', 'watch']];
export const tabOf = (path: string): Tab | undefined => UNDER.find(([p]) => path.startsWith(p))?.[1];
/* The raised Find button is retired (20 Dec 2026): search is the home's first line and every header's button. Kept for the wide rail. */
export const ACTION = { href: '/company/', label: 'Find', title: 'Look up a company', note: 'Any screened company, its scores and chart', icon: 'search' } as const;

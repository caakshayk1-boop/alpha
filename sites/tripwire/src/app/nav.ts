/* Tripwire's one nav list: the home's tabs and its "More" list, read by the home and by the frame every other page wears
   (layouts/Shell.astro), so the two can never drift apart.
   20 Dec 2026 (owner: four apps that each say plainly what they are for): Tripwire is the night console, so its five tabs follow
   one night: Tonight (what the rules did at this close, the queue and the edition), Book (open positions), Record (every
   closed result), Rules (the three rules, their engines and the method) and You (this device's Desk and guardrails). The
   raised Edition button folds into Tonight. Every address still works. */
export type Tab = 'today' | 'book' | 'record' | 'rules' | 'you';
export const TABS: { id: Tab; label: string; title: string; icon: string }[] = [
  { id: 'today', label: 'Tonight', title: 'Tonight', icon: 'moon' },
  { id: 'book', label: 'Book', title: 'The book', icon: 'book' },
  { id: 'record', label: 'Record', title: 'The record', icon: 'record' },
  { id: 'rules', label: 'Rules', title: 'The rules', icon: 'rules' },
  { id: 'you', label: 'You', title: 'Your desk', icon: 'user' },
];
export const MORE: { href: string; label: string; note: string }[] = [
  { href: '/edition/', label: 'Editions', note: 'Every night, written up' },
  { href: '/overview/', label: "Tonight's queue", note: 'Every name, settled or due' },
  { href: '/engines/', label: 'Engines', note: 'Scorecards and funnels' },
  { href: '/method/', label: 'Method', note: 'How the record is kept' },
  { href: '/desk/', label: 'Desk', note: 'Your notes and follows' },
  { href: '/guardrails/', label: 'Guardrails', note: 'Your limits, on this device' },
  { href: '/status/', label: 'Status', note: 'Feeds and freshness' },
  { href: '/privacy/', label: 'Privacy', note: 'What stays on this device' },
  { href: '/terms/', label: 'Terms', note: 'Paper only, not advice' },
];
/* Where each tab lives, as a link from any other page: the home opens the tab named in its hash. */
export const TAB_HREF = (id: Tab) => (id === 'today' ? '/' : `/#t=${id}`);
/* The tab a page belongs to, so the tab bar can light it. */
const UNDER: [string, Tab][] = [['/overview/', 'today'], ['/edition/', 'today'], ['/engines/', 'rules'], ['/method/', 'rules'], ['/book/', 'book'], ['/record/', 'record'], ['/rules/', 'rules'], ['/desk/', 'you'], ['/guardrails/', 'you']];
export const tabOf = (path: string): Tab | undefined => UNDER.find(([p]) => path.startsWith(p))?.[1];
/* The raised centre action is retired (20 Dec 2026): the edition is Tonight's own. Kept as a link for the wide-screen rail. */
export const ACTION = { href: '/edition/', label: 'Edition', title: 'Read the rule-run edition', note: 'A dated breakdown of entries, skips and closes', icon: 'play' } as const;

/* Rulebook's one nav list (9 Dec 2026): the home's tabs and its "More" list, read by the home and by the frame every
   other page wears (layouts/Shell.astro), so the two can never drift apart. */
export type Tab = 'today' | 'book' | 'screens' | 'record';
export const TABS: { id: Tab; label: string; title: string; icon: string }[] = [
  { id: 'today', label: 'Ledger', title: 'The ledger', icon: 'today' },
  { id: 'book', label: 'Entries', title: 'Open entries', icon: 'book' },
  { id: 'screens', label: 'Screens', title: 'The screens', icon: 'screens' },
  { id: 'record', label: 'Record', title: 'The record', icon: 'record' },
];
export const MORE: { href: string; label: string; note: string }[] = [
  { href: '/overview/', label: 'Ledger console', note: 'The full account, reconciled' },
  { href: '/calls/', label: 'All entries', note: 'Every entry, open and closed' },
  { href: '/screens/', label: 'Screens in full', note: 'Every test and every run' },
  { href: '/record/', label: 'Full record', note: 'Every result, kept' },
  { href: '/models/', label: 'Models', note: 'How each screen thinks' },
  { href: '/editions/', label: 'Editions', note: 'Week by week' },
  { href: '/practice/', label: 'Practice', note: 'The Gate and the Plan' },
  { href: '/gate/', label: 'The Gate', note: 'Check one paper entry' },
  { href: '/plan/', label: 'The Plan', note: 'Write a monthly plan' },
  { href: '/method/', label: 'Method', note: 'How the book works' },
  { href: '/status/', label: 'Status', note: 'What is fresh, what is not' },
  { href: '/about/', label: 'About', note: 'Who keeps this record' },
  { href: '/privacy/', label: 'Privacy', note: 'What stays on this device' },
  { href: '/terms/', label: 'Terms', note: 'Paper only, not advice' },
];
/* Where each tab lives, as a link from any other page: the home opens the tab named in its hash. */
export const TAB_HREF = (id: Tab) => (id === 'today' ? '/' : `/#t=${id}`);
/* The tab a page belongs to, so the tab bar can light it. */
const UNDER: [string, Tab][] = [['/overview/', 'today'], ['/terminal/', 'today'], ['/editions/', 'today'], ['/calls/', 'book'], ['/call/', 'book'], ['/name/', 'book'], ['/screens/', 'screens'], ['/models/', 'screens'], ['/record/', 'record']];
export const tabOf = (path: string): Tab | undefined => UNDER.find(([p]) => path.startsWith(p))?.[1];
/* The app's one main action (9 Dec 2026, after WishVolt's "Check a purchase"): the raised centre button of the phone
   tab bar, the bright card on the home and the pill under the rail's tabs all open it. */
export const ACTION = { href: '/gate/', label: 'Practice', title: 'Check one paper entry', note: 'Set a stop, size and loss limit before you record', icon: 'shield' } as const;

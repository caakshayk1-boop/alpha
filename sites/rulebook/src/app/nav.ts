/* Rulebook's one nav list (9 Dec 2026): the home's tabs and its "More" list, read by the home and by the frame every
   other page wears (layouts/Shell.astro), so the two can never drift apart. */
export type Tab = 'today' | 'book' | 'screens' | 'record' | 'practice';
export const TABS: { id: Tab; label: string; title: string; icon: string }[] = [
  { id: 'today', label: 'Ledger', title: 'The ledger', icon: 'ledger' },
  { id: 'book', label: 'Holdings', title: 'Holdings', icon: 'book' },
  { id: 'screens', label: 'Screens', title: 'The four screens', icon: 'filter' },
  { id: 'record', label: 'Record', title: 'The record', icon: 'record' },
  { id: 'practice', label: 'Practice', title: 'Practice', icon: 'target' },
];
/* 13 Dec 2026 (owner: every page in one app flow): the list no longer repeats the tabs or the centre button. Entries,
   Screens and Record in full open from their own tab's card ("View entries", "Every screen in full", "Full record"); the
   Gate is the raised Practice button. Every address still works. */
export const MORE: { href: string; label: string; note: string }[] = [
  { href: '/overview/', label: 'The full account', note: 'Every rupee, reconciled' },
  { href: '/models/', label: 'Models', note: 'How each screen thinks' },
  { href: '/editions/', label: 'Editions', note: 'Week by week, for members' },
  { href: '/method/', label: 'How it works', note: 'The book, the charges, the rules' },
  { href: '/status/', label: 'Status', note: 'What is fresh, what is not' },
  { href: '/about/', label: 'About', note: 'Who keeps this record' },
  { href: '/privacy/', label: 'Privacy', note: 'What stays on this device' },
  { href: '/terms/', label: 'Terms', note: 'Paper only, not advice' },
];
/* Where each tab lives, as a link from any other page: the home opens the tab named in its hash. */
export const TAB_HREF = (id: Tab) => (id === 'today' ? '/' : `/#t=${id}`);
/* The tab a page belongs to, so the tab bar can light it. */
const UNDER: [string, Tab][] = [['/gate/', 'practice'], ['/plan/', 'practice'], ['/practice', 'practice'], ['/overview/', 'today'], ['/terminal/', 'today'], ['/editions/', 'today'], ['/calls/', 'book'], ['/call/', 'book'], ['/name/', 'book'], ['/screens/', 'screens'], ['/models/', 'screens'], ['/record/', 'record']];
export const tabOf = (path: string): Tab | undefined => UNDER.find(([p]) => path.startsWith(p))?.[1];
/* 20 Dec 2026 (owner: four apps that each say plainly what they are for): Rulebook is the ledger book. Five tabs: Ledger, Holdings,
   Screens, Record and Practice; the raised centre button is retired and Practice (the Gate and the Plan) is a tab. */
/* The app's one main action (9 Dec 2026, after WishVolt's "Check a purchase"): the raised centre button of the phone
   tab bar, the bright card on the home and the pill under the rail's tabs all open it. */
export const ACTION = { href: '/gate/', label: 'Practice', title: 'Check one paper entry', note: 'Set a stop, size and loss limit before you record', icon: 'shield' } as const;

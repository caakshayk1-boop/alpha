/* Tripwire's one nav list (9 Dec 2026): the home's tabs and its "More" list, read by the home and by the frame every
   other page wears (layouts/Shell.astro), so the two can never drift apart. */
export type Tab = 'today' | 'book' | 'record' | 'rules';
export const TABS: { id: Tab; label: string; title: string; icon: string }[] = [
  { id: 'today', label: 'Today', title: 'Today', icon: 'today' },
  { id: 'book', label: 'Book', title: 'The book', icon: 'book' },
  { id: 'record', label: 'Record', title: 'The record', icon: 'record' },
  { id: 'rules', label: 'Rules', title: 'The rules', icon: 'rules' },
];
/* 12 Dec 2026 (owner: every page in one app flow): the list no longer repeats the tabs. The Book, Record and Rules pages in
   full open from their own tab's card ("Every position in full", "Full record", "The rule book"); the control room is
   tonight's queue, the one thing it holds that Today does not. Every address still works. */
export const MORE: { href: string; label: string; note: string }[] = [
  { href: '/overview/', label: "Tonight's queue", note: 'Every name, settled or due' },
  { href: '/edition/', label: 'Edition', note: 'The nightly write-up' },
  { href: '/engines/', label: 'Engines', note: 'Scorecards and funnels' },
  { href: '/guardrails/', label: 'Guardrails', note: 'Your limits, on this device' },
  { href: '/desk/', label: 'Desk', note: 'Your notes and follows' },
  { href: '/method/', label: 'Method', note: 'How the record is kept' },
  { href: '/status/', label: 'Status', note: 'Feeds and freshness' },
  { href: '/privacy/', label: 'Privacy', note: 'What stays on this device' },
  { href: '/terms/', label: 'Terms', note: 'Paper only, not advice' },
];
/* Where each tab lives, as a link from any other page: the home opens the tab named in its hash. */
export const TAB_HREF = (id: Tab) => (id === 'today' ? '/' : `/#t=${id}`);
/* The tab a page belongs to, so the tab bar can light it. */
const UNDER: [string, Tab][] = [['/overview/', 'today'], ['/edition/', 'today'], ['/engines/', 'rules'], ['/book/', 'book'], ['/record/', 'record'], ['/rules/', 'rules']];
export const tabOf = (path: string): Tab | undefined => UNDER.find(([p]) => path.startsWith(p))?.[1];
/* The app's one main action (9 Dec 2026, after WishVolt's "Check a purchase"): the raised centre button of the phone
   tab bar, the bright card on the home and the pill under the rail's tabs all open it. */
export const ACTION = { href: '/edition/', label: 'Edition', title: 'Read the rule-run edition', note: 'A dated breakdown of entries, skips and closes', icon: 'play' } as const;

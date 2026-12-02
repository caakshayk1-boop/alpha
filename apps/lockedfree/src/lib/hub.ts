/** Rulebook's line for the askakshay hub (30 Nov 2026, docs/family/PLAN.md step 3): what Rulebook says about the day and about each
 *  company, in the shape every tool publishes (askakshay-hub/1). Alpha reads it for "From the tools" and a company page's "In the
 *  tools". Only what the ledger holds: screen members at their last run and paper calls that are open or waiting to fill. Pure. */
import type { Ledger } from './ledger.ts';
import { dmy } from './view.ts';

export interface HubItem { sym: string; text: string; asOf: string | null; href: string }
export interface Hub { schema: 'askakshay-hub/1'; tool: 'rulebook'; asOf: string | null; headline: string; items: HubItem[]; bySym: Record<string, { text: string; href: string }[]> }

const SITE = 'https://lockedfree.askakshay.com';
export function buildHub(L: Ledger, lists: Record<string, { name: string; symbols: string[]; asOf: string | null }>, slug: (p: Ledger['picks'][number]) => string): Hub {
  const name = (id: string) => lists[id]?.name ?? id;
  const live = L.picks.filter((p) => p.status === 'open' || p.status === 'pending').sort((a, b) => b.first_listed_run.localeCompare(a.first_listed_run));
  const bySym: Hub['bySym'] = {};
  const add = (sym: string, text: string, href: string) => { (bySym[sym] ??= []).push({ text, href }); };
  for (const [id, l] of Object.entries(lists)) for (const s of l.symbols) add(s, `In the ${l.name} screen${l.asOf ? ` at its ${dmy(l.asOf)} run` : ''}`, `${SITE}/screens/#${encodeURIComponent(id)}`);
  for (const p of live) add(p.symbol, `Paper entry ${p.status === 'open' ? 'open' : 'waiting to fill'}, listed by the ${name(p.screen_id)} screen on ${dmy(p.first_listed_run)}`, `${SITE}/call/${slug(p)}/`);
  const open = live.filter((p) => p.status === 'open').length, pending = live.length - open;
  const headline = live.length === 0 ? 'No paper entry is open or waiting to fill.' : `${open} paper ${open === 1 ? 'entry' : 'entries'} open${pending ? `, ${pending} waiting to fill` : ''}.`;
  return {
    schema: 'askakshay-hub/1', tool: 'rulebook', asOf: L.as_of, headline,
    items: live.slice(0, 5).map((p) => ({ sym: p.symbol, text: `${p.status === 'open' ? 'Open' : 'Waiting'} · ${name(p.screen_id)} screen`, asOf: p.first_listed_run, href: `${SITE}/call/${slug(p)}/` })),
    bySym,
  };
}

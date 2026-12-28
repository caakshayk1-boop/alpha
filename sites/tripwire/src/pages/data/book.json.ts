/* The paper book's headline as data (21 Dec 2026), for Radar's Books summary. Radar used to add up every research
   observation (369 of them) and show that as Tripwire's result; this file carries the figure the Record page shows,
   from the same scoreboard() over the same corrected ledger, so the two cannot disagree. Nothing is recounted here. */
import type { APIRoute } from 'astro';
import { SHADOW_ENGINES } from '@tw/ledger.ts';
import { tw, lastDay } from '../../lib/load.ts';

export const GET: APIRoute = () => {
  const { lv, sb } = tw();
  const open = lv.lifecycles.filter((x) => x.owner === 'engine' && x.state === 'open' && !SHADOW_ENGINES.has(x.engine)).length;
  /* 28 Dec 2026: Alpha printed the research record's 131 open observations as Tripwire's open count; the book holds 25. */
  const awaiting = lv.lifecycles.filter((x) => x.owner === 'engine' && x.state === 'awaiting' && !SHADOW_ENGINES.has(x.engine)).length;
  const body = {
    schema: 'tripwire-book/1',
    asOf: lastDay()?.asOf ?? null,
    basis: 'Closed paper-book positions in R, after modelled costs; open positions are not in the total',
    closedR: sb.totalR, closes: sb.n, winRate: sb.enough ? sb.winRate : null, minimumSample: sb.needed,
    open, awaiting,
    record: 'https://tripwire.askakshay.com/record/',
  };
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

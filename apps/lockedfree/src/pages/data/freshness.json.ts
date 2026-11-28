// /data/freshness.json (28 Nov 2026): the same rows as /status/, as data, so the hub's family tile reads Rulebook's dates without
// parsing HTML. Shape follows Tripwire's /data/freshness.json: { schema, files: [{ id, label, asOf, cadence }] }.
import { statusRows } from '../../lib/statusrows.ts';
export const GET = () => new Response(JSON.stringify({ schema: 'rulebook-freshness/1', files: statusRows().map((r) => ({ id: r.id, label: r.name, asOf: r.asOf, cadence: r.cadence })) }), { headers: { 'content-type': 'application/json' } });

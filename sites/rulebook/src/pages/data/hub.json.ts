import { latestLists, ledger } from '@rb/data.ts';
import { callSlug } from '@rb/callpage.ts';
import { buildHub } from '@rb/hub.ts';

/** /data/hub.json: Rulebook's line for the askakshay hub (src/lib/hub.ts). */
export function GET() {
  return Response.json(buildHub(ledger(), latestLists(), callSlug));
}

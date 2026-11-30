import { latestLists, ledger } from '../../lib/data.ts';
import { callSlug } from '../../lib/callpage.ts';
import { buildHub } from '../../lib/hub.ts';

/** /data/hub.json: Rulebook's line for the askakshay hub (src/lib/hub.ts). */
export function GET() {
  return Response.json(buildHub(ledger(), latestLists(), callSlug));
}

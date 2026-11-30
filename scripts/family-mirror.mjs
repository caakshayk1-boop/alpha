// family-mirror.mjs — local previews only. This sandbox's Worker (workerd) cannot resolve the sibling askakshay sites, so the hub
// blocks read "not reached" in a preview even though production reads them fine. This script fetches each tool's real published
// files once (with curl, which goes through the environment's proxy) and serves them on localhost, mirrored by host:
//   node scripts/family-mirror.mjs            # serves http://localhost:8799/<host>/<path>
//   npx wrangler dev --local --var FAMILY_MIRROR:http://localhost:8799
// Nothing here runs in production; the Worker ignores the variable unless it is a localhost origin.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
// --local-builds: a file a sibling site has built locally but not yet deployed is served from its dist (said so in the log)
const LOCAL = process.argv.includes('--local-builds') ? { 'https://lockedfree.askakshay.com/': 'apps/lockedfree/dist/' } : {};

const FILES = [
  'https://lockedfree.askakshay.com/data/freshness.json', 'https://lockedfree.askakshay.com/data/snapshot.json', 'https://lockedfree.askakshay.com/data/hub.json',
  'https://tripwire.askakshay.com/data/freshness.json', 'https://tripwire.askakshay.com/data/signals.json',
  'https://apexpro.askakshay.com/',
];
const store = new Map();
for (const u of FILES) {
  try { store.set(u.replace('https://', '/'), execFileSync('curl', ['-sfL', '-m', '20', u], { maxBuffer: 64 << 20 })); console.log(`mirrored ${u}`); }
  catch {
    const base = Object.keys(LOCAL).find((b) => u.startsWith(b)), f = base && LOCAL[base] + u.slice(base.length);
    if (f && existsSync(f)) { store.set(u.replace('https://', '/'), readFileSync(f)); console.log(`not live yet, served from the local build: ${f}`); }
    else console.log(`not reached ${u} (served as 502, as the Worker would see it)`);
  }
}
const port = Number(process.env.PORT || 8799);
createServer((req, res) => {
  const body = store.get(req.url.split('?')[0]);
  if (!body) { res.writeHead(502); res.end(); return; }
  res.writeHead(200, { 'content-type': req.url.endsWith('.json') ? 'application/json' : 'text/html' }); res.end(body);
}).listen(port, () => console.log(`family mirror on http://localhost:${port}`));

// The build-time health stamp (blueprint Phase 0, playbook P0-02): every site ships /health.json next to
// /build.json, so an uptime check can tell a live, current deploy from a stale or broken one without
// scraping a page. Each site's postbuild writes it from the SAME commit and built_at values it writes
// into build.json — one release, two stamps, never two sources of truth. The payload is facts a stranger
// may know: status, site, commit, built_at, and the as-of date of the data the build was made from,
// where the build knows it. No secrets, no internal paths, no account identifiers.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function writeHealth(dist, { site, commit, built_at, data_as_of = null }) {
  const health = { status: 'ok', site, commit, built_at, data_as_of };
  writeFileSync(join(dist, 'health.json'), JSON.stringify(health) + '\n');
  return health;
}

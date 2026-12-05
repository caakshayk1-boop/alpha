// The family generation check (packages/ui/generation-live.mjs): re-judge this page's freshness pills by the
// visitor's calendar, and compare the ledger night this page was built from against the newest published one
// (the Worker's /api/snapshots, read from the repository at request time — its last day is the ledger's last
// night). A newer published night puts the marked regions into their designed superseded state; anything else
// leaves the page exactly as built. The gate has its own restating feed (gate-live.ts); this is the mechanism
// for everything that cannot restate. Runs again on client-side navigation, like the rest of the shell.
import { initGenerationLive } from '@askakshay/ui/generation-live';

initGenerationLive();
document.addEventListener('astro:page-load', () => initGenerationLive());

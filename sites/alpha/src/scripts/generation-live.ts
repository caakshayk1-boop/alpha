// The family generation check (packages/ui/generation-live.mjs): re-judge this page's freshness pills by the
// visitor's calendar, and compare the screen edition this page was built from against the newest published
// one (the Worker's /api/feed-date probe). A newer published edition puts the marked regions into their
// designed superseded state; anything else leaves the page exactly as built. Runs again on client-side
// navigation, like the rest of the shell.
import { initGenerationLive } from '@askakshay/ui/generation-live';

initGenerationLive();
document.addEventListener('astro:page-load', () => initGenerationLive());

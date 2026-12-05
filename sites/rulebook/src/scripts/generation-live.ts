// The family generation check (packages/ui/generation-live.mjs): re-judge this page's freshness pills by the
// visitor's calendar, and compare the ledger edition this page was built from against the newest one the
// ledger job has published to the repository (a Range read of the ledger file's head, where its as_of sits —
// Rulebook's Worker serves no ledger route, and the repository is the ledger's own source of truth). A newer
// published edition puts the marked regions into their designed superseded state; anything else leaves the
// page exactly as built. The home ledger pill's stricter session verdict (ledger-pill.ts) still applies on
// top: this script's calendar re-judgement can only hold or downgrade, and ledger-pill only downgrades.
import { initGenerationLive } from '@askakshay/ui/generation-live';

initGenerationLive();
document.addEventListener('astro:page-load', () => initGenerationLive());

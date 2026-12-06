# ApexPro — agent rules

**ApexPro was retired on 1 Dec 2026 (the owner: "just retire").** apexpro.askakshay.com now redirects to Alpha and serves a
service-worker kill switch (`apps/apexpro/worker.mjs`). Its chosen features are rebuilt in the new Alpha (`sites/alpha`): score
confidence with the source ladder, the Time Machine with RSI and divergence, the Desk's notes, review dates and checkpoints, and the
sector heat map. The rules below applied to the retired app and are kept for the record.

These rules apply only to `apps/apexpro/`, `wrangler.apexpro.jsonc`, and the
ApexPro Ultimatum documents at this root. Other products are out of scope.

- Read APEXPRO-ULTIMATUM.md in full; follow its gated run order.
- The owner authorized local skill wrappers and proceeding through all steps on 2026-11-16.
- Prior stop/approval gates are overridden; document decisions and continue through to an open PR. Production deploys only when the owner merges to main.
- Design law will live in DESIGN.md; tokens will live in tokens.css only.
- Vanilla JS ES modules only. No frameworks or CDN scripts.
- Motion follows Part D; reduced motion is first-class.
- API endpoints, scores, ladder and vet rules are read-only for this work.
- Missing data stays missing. Copy is educational, without return claims.
- Preserve every existing localStorage key and all Desk data.
- CSS/JS releases require a service-worker VERSION and SHELL update together.
- End each work session with a BUILD-LOG.md entry: changed / verified / untouched.

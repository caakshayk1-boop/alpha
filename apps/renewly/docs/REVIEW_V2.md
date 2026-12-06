# Renewly review v2 — 13 November 2026

## Product and design

Belivune's local `site.css`, `app.css`, landing page and v13 release notes informed this redesign: warm paper, forest green, lavender/peach surfaces, editorial serif accents, rounded controls and a single useful next action.

- Rebuilt the public landing page with layered color, an illustrative notebook, feature cards, country checklists and concise capability disclosures. Includes dark appearance, keyboard focus and reduced-motion support.
- Updated shared native/web notebook colors, surfaces and navigation. Decorative content is clipped to avoid narrow-screen overflow.
- Added a next-step card based on real saved items: oldest due/overdue first, then a missing date, then the earliest upcoming date. Closed items are excluded. The action opens the actual item; it never renews, pays or fabricates a date.
- Removed the duplicate large introductory dashboard card. Kept add/capture/settings actions and the factual filters and history.
- Onboarding now starts with a clean notebook by default; fictional examples are explicitly optional.
- Preserved existing storage, recurrence, manual capture confirmation, export and cloud isolation boundaries.

## Verification

- TypeScript and ESLint passed.
- 203 domain tests, 61 mobile unit tests (including 3 next-step priority tests), and 3 Worker routing/security tests passed.
- 14 local notebook browser tests and 4 landing tests passed. Includes 320px layout, dark mode, reduced motion, CRUD, recurrence, ambiguous capture, reset and JSON export.
- Two assembled Worker browser tests passed for desktop/phone, including deep-link refresh, persistence, navigation, export and missing-asset 404.
- Production Next static export and Expo web build passed.
- Both desktop and phone end-to-end tests also passed against the live workers.dev deployment.
- Deployment: `ceb988ae-e4a5-40ab-9a52-a7bb849449de`, Worker `renewly`.

## Domain and release boundary

The deployed review is available at https://renewly.askakshay.workers.dev/ with the notebook at `/app/`. Cloudflare accepts the `renewly.askakshay.com` custom-domain binding, and HTTPS requests with that hostname routed directly to Cloudflare serve the Worker. Public DNS still returns NXDOMAIN. Reapplying and reprovisioning the binding did not resolve DNS. Current OAuth credentials cannot read DNS records (403); the private DNS token request timed out.

A Cloudflare token with DNS Edit scoped to `askakshay.com` is needed to inspect and repair only the Renewly record. Alternatively, in Cloudflare DNS create/repair a proxied CNAME `renewly` pointing to `renewly.askakshay.workers.dev`, retaining the Worker custom-domain binding. Verify public DNS and HTTPS before considering the requested-domain task complete. Do not change other application records.

This remains a local notebook review. Cloud accounts, scheduled push, OCR, purchases, native signing and App Store release are not activated by the redesign. Existing native release checklist remains applicable. Latest dependency audit from the first review release reported 9 moderate build/lint findings and no high/critical findings; no dependency changes were made in this redesign.

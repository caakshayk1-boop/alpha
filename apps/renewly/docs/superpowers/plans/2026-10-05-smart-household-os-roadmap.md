# Renewly Smart Household OS Roadmap

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this roadmap task-by-task.

**Goal:** Deliver the approved Smart Household OS in independently testable slices while preserving the existing renewal/date correctness foundation.

**Architecture:** Execute three plans in order: foundation permissions, Today/Autopilot experience, then motion/accessibility. Capture/Vault, cloud sync, push, and billing remain separate follow-on projects because they have independent security and operational gates.

**Tech Stack:** Existing Renewly Expo/Next/Supabase/TypeScript stack; no framework replacement.

---

## Plan order

1. `2026-10-05-household-foundation-plan.md` — domain, SQL/RLS, local state, invites/revocation.
2. `2026-10-05-today-autopilot-plan.md` — Today projections, action center, spaces/people, deterministic suggestions.
3. `2026-10-05-motion-accessibility-plan.md` — visual tokens, motion primitives, accessibility QA.

## Follow-on plans required before production claims

- **Vault/Capture:** private document lifecycle, OCR/PDF, candidate confirmation, retention, signed URLs, deletion, and cost controls.
- **Cloud Sync/Delivery:** persistent offline cache, operation IDs, conflict resolution, native push, scheduler batching, receipts, and notification actions.
- **Billing:** store products, entitlement webhooks, restore/refund/downgrade, and truthful paywall copy.
- **Globalization:** complete locale catalogue, RTL, pseudo-locale, regional packs, and local legal/content review.

## Cross-cutting checks

After each plan:

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
npx playwright test --config playwright.mobile.config.ts
```

Run `supabase db reset` and `supabase test db` whenever a migration or RLS policy changes. If Docker/Supabase is unavailable, stop at the database gate and record it in `BLOCKERS.md`; mocks do not replace SQL proof.

## Release boundary

The first Smart Household OS beta is not production-ready until two-user private/selected/household access tests, revocation tests, native accessibility tests, backup/delete tests, and the existing date/reminder gates pass. Do not enable proactive capture, private Vault retention, billing, or household sharing in public builds before their follow-on plans are complete.

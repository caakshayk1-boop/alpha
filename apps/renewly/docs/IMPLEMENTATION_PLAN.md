# Renewly Implementation Plan

**Goal:** Build a local working mobile product with safe server boundaries and a public landing page; document all remaining production gates.
**Architecture:** Isolated npm workspace with framework-free domain logic, Expo UI, Next landing page and Supabase migrations/functions.
**Tech Stack:** TypeScript, Expo, React Native, Next.js, Zod, Temporal polyfill, Vitest, Supabase.

## T1 — Domain
- [ ] Create packages/domain schemas, date/calendar/recurrence functions, scheduling, money, grouping, extraction and five JSON country packs.
- [ ] Write regression cases before implementation for month-end drift, leap years, DST gap/overlap, quiet-hour rollover, unusual zones, invalid dates, currency precision and extraction ambiguity.
- [ ] Run domain tests with explicit clock inputs and seeded generated invariants; record actual result.
## T2 — Backend
- [ ] Create supabase schema migrations with nullable incomplete dates, anchor day, ownership constraints, server-owned entitlements and RLS.
- [ ] Add transactional item operations and durable reminder digest claim/receipt design.
- [ ] Implement authenticated extraction, privacy/export/delete endpoints and fail-closed external adapters.
- [ ] Add SQL security tests and document local reset/test commands; mark unrun database tests blocked.
## T3 — Mobile
- [ ] Create Expo workspace app, token primitives and translation catalogue.
- [ ] Implement explicit demo mode with validated persisted state, onboarding, grouped list, CRUD, renewal and snooze.
- [ ] Implement capture/confirmation, settings, export and honest service readiness states.
- [ ] Provide configured-auth adapter and device smoke flow; do not imply mocked purchases or reminders are real.
## Main — Web and integration
- [ ] Create static-first public landing page with truthful copy, list preview, country checklists and early-access fallback.
- [ ] Install compatible pinned packages; typecheck each workspace, lint and test, build static web and Expo web preview.
- [ ] Review agent code for ownership, date ambiguity, unsafe storage and counterfeit success states; repair integration issues.
- [ ] Write README, blockers, release checklist and CLAUDE_CODE_FINAL.md with exact commands and actual checks.

No Git commits are made: the supplied workspace is not a Git repository. External deployment, billing or account mutations require separate authorization.

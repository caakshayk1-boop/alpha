# Renewly Today and Autopilot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the basic renewal list with a factual Today action center, household spaces/people views, and confirmation-first Autopilot suggestions.

**Architecture:** Keep suggestion generation deterministic and domain-testable before adding model inference. The UI reads permitted responsibilities only, groups each into one next action, and writes confirmations through the existing store/adapter boundaries.

**Tech Stack:** Expo Router, React Native, TypeScript, existing Renewly UI tokens/components, Vitest.

---

### Task 1: Add deterministic Today projections

**Files:**
- Create: `packages/domain/src/today.ts`
- Modify: `packages/domain/src/index.ts`
- Test: `packages/domain/test/today.test.ts`

- [ ] **Step 1: Write failing tests**

Test projection buckets `do_now`, `decide`, `assign`, `prepare`, and `watch`; test that private items not visible to the viewer never appear; test stable ordering by urgency then date.

- [ ] **Step 2: Implement pure projection functions**

Export `projectToday(items, viewerContext, today)` returning cards with `itemId`, `bucket`, `title`, `nextAction`, and `dueDate`. Use existing `groupItems`/date utilities; do not create a new date algorithm.

- [ ] **Step 3: Add factual summary counts**

Return counts for due, unresolved-date, unassigned, and completed-in-period. Do not return a fabricated health score or streak.

- [ ] **Step 4: Run domain tests and commit**

Run `npm test --workspace=@renewly/domain`; then commit with `feat: add Today projections`.

### Task 2: Build Today navigation and action cards

**Files:**
- Modify: `apps/mobile/app/index.tsx`
- Create: `apps/mobile/src/ui/TodayHeader.tsx`
- Create: `apps/mobile/src/ui/ActionCard.tsx`
- Create: `apps/mobile/src/ui/SpaceStrip.tsx`
- Modify: `apps/mobile/src/ui/components.tsx`
- Test: existing mobile Playwright coverage plus new `apps/mobile/e2e/today.spec.ts`

- [ ] **Step 1: Add a failing browser test**

Seed the local notebook with synthetic responsibilities and assert that the screen renders “Today”, a due card, an unassigned card, a people/space shortcut, and a factual summary.

- [ ] **Step 2: Implement cards from the domain projection**

Replace the current list-first landing content while retaining the existing add/edit/detail routes. Each card has one primary action and secondary edit/dismiss controls; no card silently mutates an item.

- [ ] **Step 3: Add People and Spaces shortcuts**

Use local household metadata in local mode and permitted cloud results in cloud mode. Empty states must explain how to add a member/space and must not imply sync.

- [ ] **Step 4: Run browser and type checks**

Run `npm run test:e2e -- --grep Today`, `npm run typecheck`, and `npm run lint`. Expected: pass.

- [ ] **Step 5: Commit**

```sh
git add apps/mobile/app/index.tsx apps/mobile/src/ui apps/mobile/e2e/today.spec.ts
git commit -m "feat: add household Today action center"
```

### Task 3: Add deterministic Autopilot suggestions

**Files:**
- Create: `packages/domain/src/suggestions.ts`
- Modify: `packages/domain/src/index.ts`
- Test: `packages/domain/test/suggestions.test.ts`
- Create: `apps/mobile/src/data/suggestions.ts`
- Create: `apps/mobile/src/ui/SuggestionCard.tsx`

- [ ] **Step 1: Write failing rule tests**

Cover: adding a vehicle suggests insurance/registration/service; an item without an owner suggests assignment; a null date suggests confirmation; near-identical titles suggest a possible duplicate; private evidence cannot generate a suggestion visible to unauthorized members.

- [ ] **Step 2: Implement suggestion schema and rules**

Each suggestion has `id`, `kind`, `evidenceIds`, `reason`, `status`, and proposed changes. Rules return proposals only; they never mutate responsibilities.

- [ ] **Step 3: Implement accept/edit/dismiss/never-again**

Persist suggestion decisions and audit events. Accept requires an explicit confirmation payload and creates the responsibility only after validation. “Never suggest again” is scoped to the rule kind and household/user, not a global hidden switch.

- [ ] **Step 4: Add the suggestion inbox to Today**

Render a card with evidence, reason, and four explicit actions. Use a confirmation modal for any proposed active item, assignment, or visibility change.

- [ ] **Step 5: Run tests and commit**

Run `npm test --workspace=@renewly/domain`, mobile typecheck, and the Today browser tests. Commit with `feat: add confirmation-first autopilot suggestions`.

## Today/Autopilot exit gate

The feature is ready for visual polish only when deterministic rules pass, private evidence is filtered, suggestions never mutate silently, and local/cloud mode labels remain truthful.

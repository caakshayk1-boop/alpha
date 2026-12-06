# Renewly Household Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the household, people, spaces, visibility, assignments, and permission-history foundation without weakening existing item/date/money invariants.

**Architecture:** Extend the pure domain package with validated value objects and deterministic permission predicates. Extend Supabase with household membership, spaces, assignments, visibility, and audit tables protected by RLS. Keep local mode separate and explicitly local-only until cloud synchronization is implemented.

**Tech Stack:** TypeScript, Zod schemas, Vitest, Expo/React Native, Supabase Postgres/RLS/RPC.

---

### Task 1: Add domain household schemas and permission predicates

**Files:**
- Modify: `packages/domain/src/schemas.ts`
- Create: `packages/domain/src/households.ts`
- Modify: `packages/domain/src/index.ts`
- Test: `packages/domain/test/households.test.ts`

- [ ] **Step 1: Write failing tests**

Add tests covering valid household roles (`owner`, `adult`, `contributor`, `child`), visibility (`private`, `selected`, `household`), assignment, and the rule that ownership does not grant access to another adult’s private item.

```ts
it('keeps private adult items private from the household owner', () => {
  expect(canView({ viewerId: 'owner', itemOwnerId: 'member', visibility: 'private', selectedMemberIds: [] })).toBe(false)
})

it('allows a selected member to view a selected item', () => {
  expect(canView({ viewerId: 'member', itemOwnerId: 'owner', visibility: 'selected', selectedMemberIds: ['member'] })).toBe(true)
})
```

- [ ] **Step 2: Run the focused test and verify failure**

Run `npm test --workspace=@renewly/domain -- households.test.ts`. Expected: fail because the schemas and predicate do not exist.

- [ ] **Step 3: Implement the minimal schemas and predicate**

Use Zod discriminated values and export a pure `canView` function. `household` visibility requires household membership; `selected` requires membership in `selectedMemberIds`; `private` requires `viewerId === itemOwnerId`.

- [ ] **Step 4: Run focused and full domain tests**

Run `npm test --workspace=@renewly/domain`. Expected: all existing tests plus the new permission tests pass.

- [ ] **Step 5: Commit**

```sh
git add packages/domain/src packages/domain/test/households.test.ts
git commit -m "feat: add household visibility domain rules"
```

### Task 2: Add household database tables and RLS

**Files:**
- Create: `supabase/migrations/202610050005_households.sql`
- Create: `supabase/tests/households.sql`
- Modify: `supabase/BACKEND.md`

- [ ] **Step 1: Write SQL adversarial tests**

Create fixtures for two users, one household, one private item, one selected item, and one household-visible item. Assert that the owner cannot select the member’s private item, a selected member can select selected content, revoked members cannot select anything, and contributors cannot change membership.

- [ ] **Step 2: Run the SQL tests and verify the environment gate**

Run `supabase test db` from `renewly/`. If Supabase CLI or Docker is unavailable, stop this task, record the exact blocker in `BLOCKERS.md`, and do not claim the SQL suite passed.

- [ ] **Step 3: Implement tables and constraints**

Add `households`, `household_members`, `spaces`, `responsibility_access`, and `permission_events`. Use UUID foreign keys, unique `(household_id,user_id)`, role checks, visibility checks, and timestamps. Keep private document access separate from item visibility.

- [ ] **Step 4: Add RLS policies**

Policies must derive access from active membership and visibility. Mutating membership, roles, or household settings must be restricted to the owner. Use security-definer helper functions only when their `search_path` is fixed and the function cannot bypass household boundaries.

- [ ] **Step 5: Run SQL tests and lint**

Run `supabase db reset`, `supabase test db`, and `deno lint supabase/functions supabase/tests`. Expected: all pass in the disposable local database.

- [ ] **Step 6: Commit**

```sh
git add supabase/migrations/202610050005_households.sql supabase/tests/households.sql supabase/BACKEND.md
git commit -m "feat: add household membership and access controls"
```

### Task 3: Add local household state without false sync

**Files:**
- Modify: `apps/mobile/src/data/store.tsx`
- Create: `apps/mobile/src/data/household.ts`
- Modify: `apps/mobile/src/ui/ModeNotice.tsx`
- Test: `apps/mobile/src/data/household.test.ts`

- [ ] **Step 1: Write tests**

Test creating a local household, adding members, assigning an item, setting private/shared visibility, and clearing all household state on reset/logout. Test that local mode reports `local-only` and never returns `synced`.

- [ ] **Step 2: Implement a versioned local household record**

Persist only the local profile/household metadata and existing local items. Keep private data account-free and do not enqueue cloud mutations. Reuse the existing versioned storage and validation patterns in `store.tsx`.

- [ ] **Step 3: Add mode labeling**

Show “Local household — stored on this device” in local mode and retain the existing unconfigured-backend warning. Never show a cloud member invitation as accepted locally.

- [ ] **Step 4: Run mobile typecheck and tests**

Run `npm run typecheck --workspace=@renewly/mobile` and the focused test command used by the project. Expected: pass.

- [ ] **Step 5: Commit**

```sh
git add apps/mobile/src/data apps/mobile/src/ui/ModeNotice.tsx
git commit -m "feat: add explicit local household state"
```

### Task 4: Add invite, revoke, and audit contracts

**Files:**
- Modify: `supabase/migrations/202610050005_households.sql`
- Modify: `apps/mobile/src/adapters/notebook.ts`
- Create: `apps/mobile/src/data/householdApi.ts`
- Test: `supabase/tests/households.sql`

- [ ] **Step 1: Specify state transitions**

Use `pending → active → revoked`; never reuse a revoked invitation token. Record inviter, target, role, scope, timestamps, and reason in `permission_events`.

- [ ] **Step 2: Add server RPCs**

Expose owner-only invite/revoke/role-change RPCs and member-readable household/space queries. Every RPC checks the authenticated user and household membership inside the transaction.

- [ ] **Step 3: Add adapter methods**

Implement typed methods for list household, accept invite, revoke member, and update item visibility. On network uncertainty, reload state rather than repeating a permission mutation.

- [ ] **Step 4: Run typecheck, Deno checks, and SQL tests**

Run the project’s existing typecheck/lint plus `deno check` on changed functions and `supabase test db`. Expected: pass; otherwise leave the task blocked with evidence.

- [ ] **Step 5: Commit**

```sh
git add supabase apps/mobile/src/data/householdApi.ts
git commit -m "feat: add household invitation and revocation contracts"
```

## Foundation exit gate

Do not start shared household UI until two-user SQL tests prove private/selected/household visibility, revocation invalidates access, and all existing domain tests remain green.

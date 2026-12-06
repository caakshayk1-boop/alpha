# Renewly Motion and Accessibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the warm family-friendly visual language and purposeful motion without compromising accessibility or reduced-motion behavior.

**Architecture:** Extend existing theme tokens and components instead of introducing a second UI system. Motion is state-driven, short, interruptible, and paired with a no-motion equivalent. The first pass uses React Native Animated/LayoutAnimation patterns already compatible with Expo; no new animation dependency is required.

**Tech Stack:** Expo React Native, existing theme tokens, accessibility props, Jest/Vitest-compatible component tests, Playwright web checks.

---

### Task 1: Define family-friendly tokens

**Files:**
- Modify: `apps/mobile/src/ui/theme.tsx`
- Modify: `apps/mobile/src/ui/components.tsx`
- Test: `apps/mobile/src/ui/theme.test.ts`

- [ ] **Step 1: Write token tests**

Assert that light/dark palettes expose semantic tokens for `home`, `vehicles`, `travel`, `money`, `family`, `private`, focus, danger, success, and reduced-motion spacing/transition values.

- [ ] **Step 2: Add semantic tokens**

Use warm coral, sky blue, mint, sunshine yellow, and purple accents with contrast-safe text colors. Components consume semantic tokens, not raw hex values.

- [ ] **Step 3: Run theme tests and existing lint**

Run the focused UI test and `npm run lint`. Expected: pass.

- [ ] **Step 4: Commit**

```sh
git add apps/mobile/src/ui/theme.tsx apps/mobile/src/ui/components.tsx apps/mobile/src/ui/theme.test.ts
git commit -m "feat: add family-friendly household design tokens"
```

### Task 2: Add state-driven motion primitives

**Files:**
- Create: `apps/mobile/src/ui/motion.tsx`
- Create: `apps/mobile/src/ui/motion.test.tsx`
- Modify: `apps/mobile/src/ui/ActionCard.tsx`
- Modify: `apps/mobile/src/ui/SuggestionCard.tsx`

- [ ] **Step 1: Write behavior tests**

Test that completing a card exposes the same completed state with animation disabled, and that reduced-motion mode uses an immediate transition duration of zero.

- [ ] **Step 2: Implement primitives**

Provide `MotionPreferenceContext`, `FadeSlide`, `TransferAvatar`, `CalendarRipple`, and `CompletionSparkle`. Each accepts an `enabled`/preference state and has a semantic accessibility label. The primitives must not gate actions on animation completion.

- [ ] **Step 3: Wire card transitions**

Use `FadeSlide` for cards entering Today, `TransferAvatar` for assignment changes, `CalendarRipple` for date confirmation, and a single `CompletionSparkle` for completion. Do not animate urgent colors in a way that implies emergency.

- [ ] **Step 4: Run tests and commit**

Run the focused motion tests and mobile typecheck. Commit with `feat: add accessible household motion primitives`.

### Task 3: Accessibility and visual QA

**Files:**
- Modify: `apps/mobile/app/index.tsx`
- Modify: `apps/mobile/src/ui/ActionCard.tsx`
- Modify: `apps/mobile/src/ui/SuggestionCard.tsx`
- Modify: `apps/mobile/src/ui/ItemRow.tsx`
- Create: `apps/mobile/e2e/accessibility.spec.ts`

- [ ] **Step 1: Add semantic labels and roles**

Every action card exposes a role, concise label, due-date value, and primary action. Decorative motion is hidden from screen readers. Touch targets remain at least 44 points.

- [ ] **Step 2: Add large-text and reduced-motion browser checks**

Assert the main action remains reachable at a 390px viewport and that disabling motion still leaves all text/actions visible. Use synthetic data only.

- [ ] **Step 3: Run checks**

Run `npm run test:e2e`, the mobile Playwright config, typecheck, and lint. Record any native-only gaps as unrun rather than claiming browser proof.

- [ ] **Step 4: Commit**

```sh
git add apps/mobile/app/index.tsx apps/mobile/src/ui apps/mobile/e2e/accessibility.spec.ts
git commit -m "test: verify household accessibility and reduced motion"
```

## Motion/accessibility exit gate

No motion feature ships unless the action remains usable with reduced motion, screen readers can understand the state, and browser plus native-device review shows no clipped text, unreachable controls, or contrast failure.

# Renewly Smart Household OS — Approved Design

**Date:** 2026-10-05  
**Status:** Design approved in conversation; implementation not started.

## 1. Product direction

Renewly evolves from a renewal notebook into a family-friendly household operating system for couples, families, and international households. Its job is to answer:

> What does the household need next, who owns it, and what information is missing?

The product remains calm and useful rather than an infinite social feed. Proactive intelligence may suggest actions, but important changes always require confirmation.

## 2. Experience principles

- Warm, colorful, family-friendly visual language.
- One clear next action per card.
- Custom names remain available without requiring a provider catalogue.
- Exact dates and exact amounts are visible where supplied.
- Unknown dates remain unknown; the product never invents them.
- Motion communicates state and progress, never pressure or manipulation.
- Private data is private. Household ownership does not automatically grant access to private items.
- Progress summaries use factual counts and completion history. No fabricated health score, forced streak, or artificial urgency.
- Reduced-motion mode and accessible text/contrast remain first-class requirements.

## 3. Shared product model

The core entities are:

- **Household:** a shared container with owner, members, settings, packs, and spaces.
- **Person:** an adult, contributor, or child profile with permissions and notification preferences.
- **Space:** Home, Vehicles, Travel, Money, Subscriptions, Health, School, Pets, Documents, or a custom area.
- **Responsibility:** a deadline, bill, task, appointment, maintenance activity, or follow-up.
- **Document:** an optional private source connected to one or more responsibilities.
- **Suggestion:** a system-generated proposal with evidence, reason, status, and audit trail.
- **Assignment:** the person responsible for the next action, distinct from visibility.
- **Reminder:** a scheduled or local notification derived from a confirmed responsibility.
- **History event:** append-only record of confirmations, assignments, completions, renewals, snoozes, and permission changes.

Visibility is explicitly one of **private**, **selected members**, or **whole household**. Assignment and visibility are separate fields.

## 4. Roles and permissions

### Owner

Creates the household, invites/removes members, manages shared spaces and billing, and controls household settings. The owner cannot automatically read another member’s private items.

### Adult member

Can view and act on shared items, create items within permitted spaces, assign responsibilities, and manage their own private items.

### Contributor

Can view and complete assigned/shared actions and add permitted notes or receipts. Cannot change membership, billing, or household policy.

### Child profile

Can view age-appropriate assigned responsibilities and mark permitted tasks complete. Guardian controls approval, sensitive visibility, financial amounts, document access, and important exception alerts.

Permission changes must be logged, revocable, and reflected in future reads and notification recipients. Removed access must not leave active signed document URLs or cached private content available.

## 5. Navigation and major screens

### Today

The default home screen contains:

- Greeting and household context.
- **Today’s action center:** urgent, due, unassigned, and unresolved items.
- **Next up:** upcoming responsibilities grouped by time.
- People and spaces shortcuts.
- Quick capture/add/import actions.
- A factual weekly summary such as “5 responsibilities completed; 2 dates need confirmation.”

### Household

Shows members, spaces, packs, shared timeline, and household-level settings. It must not expose private items merely because the viewer is an owner.

### People

Shows each member’s permitted assignments, upcoming actions, completion history, and notification preferences. Private items remain private.

### Vault

Shows private/shared documents and their connected responsibilities. Documents are optional and do not become active data until the user confirms the extracted candidate.

### Insights

Contains useful summaries only: upcoming clusters, unresolved dates, recurring obligations, workload distribution, and confirmed completion history. It does not claim “household health” unless a transparent, user-understood calculation is later designed and validated.

## 6. Household Autopilot

Autopilot is proactive but confirmation-first. It may:

- Suggest related responsibilities after a vehicle, document, space, or member is added.
- Detect possible duplicate subscriptions or responsibilities.
- Identify missing owners, dates, or required confirmations.
- Surface clusters of upcoming deadlines.
- Recommend a weekly review.
- Suggest a responsibility transfer when evidence supports it.

It may not silently create active responsibilities, alter dates, assign people, retain documents, notify another member, spend money, cancel services, or share private data.

Every suggestion includes:

1. What was found.
2. Why it matters.
3. Source/evidence.
4. Accept, edit, dismiss, and “don’t suggest again” actions.

## 7. Weekly reset

A short guided review, available on demand and optionally scheduled:

1. Review due and unresolved items.
2. Assign unowned responsibilities.
3. Confirm uncertain dates.
4. Review upcoming costs without combining currencies.
5. Archive or dismiss irrelevant items.
6. Show factual completion summary.

It must be skippable, never punish missed participation, and never become a daily streak mechanic.

## 8. Capture and confirmation

Capture entry points: manual typing, scan/photo, text extraction, file import, CSV/calendar import, and later email forwarding. All non-manual paths create a candidate.

Candidate states:

`received → parsed → review required → confirmed → active`  
or `received → failed/discarded`.

Ambiguous dates, multiple possible expiry dates, uncertain currencies, or inferred durations require explicit selection/editing. Raw document storage is opt-in, private, size-limited, and governed by retention/deletion rules.

## 9. Motion language

- Onboarding: spaces and people gently assemble into a household map.
- Add flow: the new responsibility settles into its selected space.
- Date confirmation: a calendar ripple confirms selection; ambiguity uses side-by-side candidates.
- Assignment: the card visibly transfers between member avatars.
- Completion: the card moves to history with a single subtle sparkle/confetti effect.
- Private item: a restrained lock transition.
- Weekly reset: swipe/review transitions keep one decision in focus.
- Autopilot suggestion: cards enter softly and explain their reason.

All motion must have a static/reduced-motion equivalent. Avoid bouncing notifications, loss aversion, forced streaks, and noisy gamification.

## 10. Technical boundaries

Preserve the current workspace boundaries: Expo mobile, Next public site, pure TypeScript domain package, and Supabase backend. Extend the domain with household, membership, visibility, assignment, suggestion, and permission-history schemas only after a migration design.

Server-owned permissions, entitlements, quotas, reminder claims, and audit events must be enforced by RLS/RPC/transactional boundaries. The client cannot grant access or Plus status. Local mode must remain clearly separate from cloud mode; no unsynced write may be presented as saved.

For private documents, enforce ownership and visibility at every read, signed URL issuance, notification action, export, cache, and deletion path. Cache invalidation on logout/removal is mandatory.

## 11. Delivery sequence

1. **Design validation:** review this spec; inspect the existing app and domain boundaries.
2. **Domain slice:** household/member/space/responsibility visibility and assignment schemas with tests.
3. **Today UI:** replace the basic list with action center, people/spaces shortcuts, and factual summary.
4. **Permission slice:** invite/accept/revoke flows and RLS tests for private/selected/household items.
5. **Autopilot slice:** deterministic suggestion rules first; confirmation inbox and audit trail.
6. **Motion/accessibility pass:** add purposeful transitions, reduced-motion behavior, large text, RTL and screen-reader labels.
7. **Capture/Vault:** only after storage, retention, deletion, and confirmation gates are ready.
8. **Native/cloud verification:** real device, SQL/RLS, push, sync, restore, and deletion tests before launch claims.

## 12. Acceptance criteria

- A new household can select Couple, Family, or International starter packs.
- A user can create private, selected-member, and whole-household responsibilities.
- The owner cannot read another adult’s private item without explicit permission.
- A guardian can control child visibility and approval without exposing unnecessary financial/document fields.
- Assignment transfer, access revocation, and completion appear in history.
- Today shows clear next actions and factual counts.
- Autopilot suggestions never activate changes without confirmation.
- Unknown dates remain unknown and appear in a review queue.
- Capture candidates show source/evidence and support accept/edit/dismiss.
- Reduced motion preserves all meaning and actions.
- Local/cloud state is clearly labeled; no false sync or delivery claim appears.
- Existing date, recurrence, money, export and deletion invariants remain passing.

## 13. Explicitly out of scope

Automatic payments, bank connections, automatic cancellation, financial advice, social feed, public household records, child financial authority, forced referrals, manipulative streaks, and silent AI changes.

## 14. Open validation questions

- Which starter-pack recommendations produce the highest five-item activation for each household type?
- Do families prefer shared spaces, member views, or a combined view?
- Which responsibilities are genuinely private in couples and families?
- What document types are trusted enough for early capture testing?
- Is the weekly reset useful, or does it feel like another task?

These questions require user testing; they should not be answered by assumptions in code.

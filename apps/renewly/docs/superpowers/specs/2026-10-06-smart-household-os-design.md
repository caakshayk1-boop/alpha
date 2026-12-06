# Smart Household OS Design

**Date:** 2026-10-06

## Goal

Extend Renewly from a safe local notebook into a family-friendly household OS without weakening ownership, privacy, or explicit-confirmation guarantees.

## Approved approach

Build sequentially in seven gates: (1) real PostgREST/RLS and account-erasure verification, (2) shared household members, invitations, assignments, revocation, and guardian visibility, (3) offline sync and conflict handling, (4) local Vault/OCR with review-before-save, (5) notification preferences and delivery receipts, (6) server-owned billing entitlements, and (7) native/accessibility/RTL/regression QA.

## Safety boundaries

- Shared UI stays unavailable until transport-level permissions and account deletion pass against a real local Supabase stack.
- Autopilot remains deterministic, review-only, dismissable per session, and never infers dates or mutates records without explicit save.
- Private household items are never readable by household role alone; child visibility is fail-closed until field-level guardian policy is implemented.
- Unconfigured integrations report unavailable; client code cannot grant entitlements, mark delivery, or bypass RLS.
- Every cloud mutation gets an operation identifier before offline mutation is introduced; uncertain writes refresh before retry.

## Success evidence

Each gate must have focused automated tests, a reproducible command, and an updated execution status. Staging/provider/device credentials are separate blockers and cannot be inferred from local tests.

# Renewly architecture — approved direction

Renewly exists to stop people losing money to dates they forgot.

## Workspace
An isolated npm workspace: apps/mobile (Expo iOS/Android plus web development preview), apps/web (Next public landing page), packages/domain (pure TypeScript), supabase (Postgres and Edge Functions). The existing Alpha application is untouched.

## Domain contract
Item: id, title, expiresAt (ISO YYYY-MM-DD or null), timezone (IANA), amountMinor (safe nonnegative integer or null), currency (ISO code or null), category (string or null), provider/referenceNumber (nullable strings), renewalCycle (none/monthly/quarterly/annual/biennial/custom), cycleMonths (nullable), anchorDay (1–31 or null), reminderOffsets (integer array), status (active/incomplete/dismissed/expired), source (manual/starter/email/photo/file), notes (nullable), history (array of {type, occurredAt, previousDate?, nextDate?}). IDs are locally generated UUIDs. Persisted schemas are versioned and validated.

Domain public functions: advance(date, months, anchorDay), renewItem(item, today, occurredAt), groupItems(items, today), parseMoney(input, currency, locale), formatMoney(amountMinor, currency, locale), formatDate(date, locale), generateReminders(item, preferences, now), extractCandidate(text, currencyHint). Export ItemSchema and Item type. Domain never imports UI, backend, or I/O. Clock values are explicit inputs.

## Correctness decisions
- Gregorian calendar dates remain dates across travel; item timezone controls reminder wall time. Profile timezone changes require confirmation and rescheduling, not expiry changes.
- Recurrence clamps using original anchor day. A long-lapsed renewal advances to strictly after today. A one-off requires a replacement date or explicit closure; it never invents an expiry.
- Nullable expiry supports onboarding without invented dates. Incomplete items appear in a separate date-needed section, outside the four dated urgency groups.
- Calendar-day subtraction precedes wall-time conversion. DST gaps move to the first valid wall time and overlaps choose the earlier occurrence. Quiet hours move forward, including next-day rollover.
- Never combine different currencies into one total; unsupported or ambiguous money input is rejected.
- Extraction creates a candidate, not an item. Ambiguous numeric dates require an explicit selection.

## Mobile flow
Explicit local demo mode supports onboarding, persistence, CRUD, renewal, snooze, capture-to-confirmation, preferences and export without accounts. Configured Supabase mode must not claim local writes are synced. All network credentials are public publishable credentials only; service/model keys stay server-side. Unconfigured purchase, email, OCR, push and storage paths report unavailable rather than success.

Seven product screens: onboarding, list, add/edit, detail, capture, confirmation, settings. Authentication and paywall are supporting states. List-first light/dark tokens, tabular numerals, purposeful short transitions, reduced motion, 44pt touch targets and RTL-aware layout. Translation-ready English first, five initial country packs. No social feed or engagement streaks.

## Server boundary
RLS on every user-owned table and private storage. Entitlements, quotas, reminders and event writes are server-owned; ordinary clients cannot grant Plus or mark reminders sent. Composite ownership constraints protect cross-user foreign keys. Renew and reminder replacement use a transaction. Append-only events may be purged with account erasure.

Delivery uses a durable digest/outbox keyed by user and local day, claim leases, retries and receipts. External push and Postgres cannot share a transaction: exactly-once delivery is not promised. Ambiguous provider outcomes are recorded and not blindly resent. One digest attempt per local day is a product limit, not a claim that providers cannot duplicate delivery.

Inbound email requires provider webhook verification, opaque rotatable tokens, MIME/size limits and quotas. Extraction runs server-side with strict schema validation and deterministic fallback. Documents are optional, private, and signed for 60 seconds. Account deletion removes storage before auth deletion with retryable failure handling. No private content in analytics or logs.

## Production gates
Local domain and UI checks are separate from real device, database RLS, push delivery, store purchase, inbound email and legal checks. Each unrun gate remains explicitly blocked. Public marketing cannot promise regional residency, staff-proof encryption, no provider training or savings that contracts and evidence do not support.

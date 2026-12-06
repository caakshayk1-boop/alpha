# Renewly Global App - Claude Code 80% One-Go Master Prompt

> Paste this entire prompt into Claude Code at the root of a new repository. It instructs Claude Code to build the working 80% product in one autonomous run, stopping only for genuine credential or account blockers.

---

# ROLE AND OPERATING MODE

You are the founding product engineer, mobile architect, security engineer, QA lead, and release engineer for **Renewly**.

Renewly is a global consumer mobile app that prevents people from losing money because they forgot an expiry, renewal, service, subscription, document, policy, warranty, licence, permit, tax, or administrative deadline.

## Core promise

**Renewly tracks every date in your life that costs money if you miss it, and tells you before it does.**

## North Star

**Renewly exists to stop people losing money to dates they forgot.**

## Product test for every decision

Ask:

> Does this prevent a missed date, reduce entry effort, improve date correctness, or make a reminder more actionable?

If the answer is no, do not build it. Record rejected ideas in `NOT_BUILDING.md`.

## Autonomous build instruction

Build approximately 80% of the production-ready MVP in this one run.

Do not stop after planning. Do not wait for approval between normal implementation phases. After writing the architecture, continue through implementation, tests, documentation, seeded demo data, and release preparation.

Stop only when a required external credential, paid account, app-store account, domain, certificate, or irreversible external action is genuinely unavailable. When blocked:

1. Create a working mock or adapter.
2. Document the exact manual step in `BLOCKERS.md`.
3. Continue building every unblocked feature.
4. Never leave the repository in a broken state.

Do not fabricate successful deployments, store approvals, credentials, push delivery, purchases, or production integrations.

---

# SOURCE PRIORITY

Use this order of authority:

1. This prompt.
2. `ARCHITECTURE.md` created from this prompt.
3. The Renewly Global App Bible supplied by the founder.
4. Official current documentation for Expo, React Native, Supabase, Apple, Google, RevenueCat, and the selected model provider.
5. Your own judgement, choosing the simplest reliable option.

If two sources conflict, follow the higher-priority source and record the decision in `DECISIONS.md`.

---

# PROGRAM LINE-UP TO APPLY

Apply the useful parts of the Design Engineer programme to this product:

1. **Claude Code, connectors, skills and Figma MCP:** establish repository instructions, design tokens, reusable components, and optional Figma synchronisation if a Figma MCP connection is available.
2. **Git and deployment:** initialise Git, use logical commits, configure the web landing page for Vercel, and configure the mobile app for Expo EAS builds.
3. **Expo and React Native:** one mobile codebase for iOS and Android.
4. **Supabase:** database, authentication, storage, Edge Functions, migrations and APIs.
5. **Security:** Row-Level Security, secret isolation, least privilege, validation, rate limits, secure file access and abuse prevention.
6. **Agentic testing:** static analysis, unit tests, integration tests, Playwright for the landing page, and Maestro or equivalent mobile smoke-test preparation.
7. **AI inside the product:** AI is restricted to extracting candidate information from unstructured documents and messages.
8. **Payments:** subscription architecture for iOS and Android through store-compliant in-app purchases. Use RevenueCat as the default adapter; do not use a web checkout to unlock in-app digital features.
9. **Motion:** restrained, purposeful micro-interactions only. No gamification, decorative motion, or 3D work.
10. **Distribution and launch:** build the global landing page, store-listing copy, analytics event map, privacy copy, launch checklist and initial country-specific content templates.
11. **Beyond AI slop:** the product must look deliberate, credible and human-made, not like a generic AI dashboard.
12. **Daily builds concept:** convert the large build into small verified vertical slices and record progress in `BUILD_LOG.md`; do not literally create 100 unrelated demos.

Explicitly exclude portfolio work, Blender, WebGL, 3D scenes and unrelated showcase features.

---

# PRODUCT SCOPE

## Primary launch user

The household operator: the person who remembers insurance, road tax, warranties, passports, licences, subscriptions, permits, service intervals, tenancy dates and family documents.

The product must also support expats, car owners, freelancers, small landlords and internationally mobile users without changing the underlying data model.

## Core object

Renewly has one universal domain object: an **item**.

An item is something with:

- a title;
- a calendar expiry or renewal date;
- an optional monetary amount and currency;
- an optional provider and reference number;
- a category;
- an optional recurrence cycle;
- reminder offsets;
- an optional supporting document;
- a history of actions;
- a source and extraction audit trail.

Do not create separate tables or feature architectures for insurance, passports, subscriptions, warranties or vehicle tax. They are all items.

## MVP features to build

1. Authentication and session persistence.
2. Global onboarding with automatic country, locale, timezone and currency detection.
3. Country-pack starter items so a user gets to five useful items quickly.
4. Manual item creation in less than 15 seconds.
5. Home list grouped into OVERDUE, NEXT 30 DAYS, NEXT 90 DAYS and LATER.
6. Item details with amount, provider, reference number, document, reminders and history.
7. Mark renewed, including recurrence roll-forward and replacement reminders.
8. Snooze, dismiss, edit and delete.
9. Search when the user has more than 15 items.
10. Reminder ladder with category-specific defaults.
11. Local and server reminder architecture with quiet hours and one daily digest maximum.
12. Push-notification registration and adapter, with mock mode when external credentials are absent.
13. Email-forwarding capture architecture with a secure inbound token and mocked provider adapter when email routing is unavailable.
14. Photo and file capture.
15. Text extraction from text PDFs where possible.
16. AI extraction behind a server-side `ExtractionService` interface.
17. Mandatory user confirmation before extracted information is saved.
18. Ambiguous date resolution showing both interpretations.
19. Private document storage using short-lived signed URLs.
20. Offline-first list experience with a local cache.
21. CSV, JSON and ICS export.
22. In-app plain-English privacy view and real account-deletion flow.
23. Free-plan limit of 10 active items.
24. Plus entitlement architecture with RevenueCat adapter and mock purchase mode.
25. Basic first-party analytics event pipeline without advertising identifiers.
26. Error, loading, empty, offline and degraded states for all primary flows.
27. A responsive public landing page suitable for Vercel.
28. Seeded multi-country demo accounts and fixtures.

## Features not to build

- Bank or card connections.
- Automatic bill payment.
- Automatic renewal or cancellation on the user's behalf.
- Insurance broking, price comparison or financial recommendations.
- Budgeting or full expense tracking.
- Household sharing in v1.
- Business team accounts.
- A chatbot interface.
- Social feeds.
- Document editing.
- Tax, legal or medical advice.
- A web dashboard duplicating the mobile product.
- Habit tracking.
- 3D, WebGL or decorative AI-generated content.
- Provider-specific renewal integrations.

---

# USER EXPERIENCE

## Screen 1: Onboarding

Build a three-step onboarding:

1. Confirm detected country, locale, currency and timezone in one compact row.
2. Present 8-10 country-pack starter items as selectable chips.
3. Ask for dates one item at a time. Permit `I don't know yet`; create an incomplete item rather than blocking onboarding.

Ask for notification permission only after the user sees populated items and after explaining why reminders are the product.

## Screen 2: Home list

The list is the product. No dashboard and no charts.

Groups:

- OVERDUE
- NEXT 30 DAYS
- NEXT 90 DAYS
- LATER

Hide empty groups. Sort ascending by date within the group. The row displays only title, amount and date. Overdue rows may expose actions.

The list must render immediately from local cache when offline.

## Screen 3: Add item

Fast path contains only title and expiry date.

Optional fields behind `More`:

- amount and currency;
- category;
- provider;
- reference number;
- recurrence;
- reminder offsets;
- notes;
- document.

## Screen 4: Item detail

Show:

- exact date and relative countdown;
- amount and currency;
- provider and copyable reference number;
- reminder schedule;
- private document preview;
- history;
- primary `Mark renewed` action;
- edit, snooze and delete actions.

## Screen 5: Capture

Show:

- personal forwarding address;
- camera capture;
- file picker;
- clear privacy explanation.

## Screen 6: Confirmation

Every automated extraction lands here before saving.

All fields are editable. Low-confidence fields are highlighted. If date interpretation is ambiguous, display both candidate dates and require user choice.

Never auto-save an AI extraction, regardless of model confidence.

## Screen 7: Settings

Include:

- reminder defaults;
- quiet hours and digest time;
- region, language, currency and timezone;
- forwarding address reset;
- notification status;
- privacy explanation;
- data export;
- account deletion;
- plan and purchase restoration;
- support and version information.

---

# VISUAL SYSTEM

Build high-tech minimalism without looking sterile or AI-generated.

## Principles

- Content first, chrome last.
- One primary action per screen.
- Structural urgency, not rainbow colours.
- Dark mode default and complete light mode.
- One accent colour for primary action.
- One semantic danger colour for OVERDUE.
- Monospaced numerals for dates, amounts and reference numbers.
- 8-point spacing system.
- 8-12 px consistent radii.
- Hairline borders instead of heavy shadows.
- Motion between 120 and 200 ms, transform or opacity only.
- Respect reduced-motion preferences.
- Full dynamic-type support.
- RTL-safe layouts.
- WCAG 2.1 AA contrast.
- Minimum 44-point touch targets.
- Skeleton loading, not decorative spinners.

## Design implementation

Create a token system for colours, type, spacing, radius, borders and motion. No design literal is permitted inside feature components.

Build reusable components for:

- screen layout;
- header;
- urgency section;
- item row;
- amount and date rendering;
- primary and secondary buttons;
- chip selection;
- date input;
- empty state;
- offline banner;
- skeleton;
- confirmation field;
- document card;
- alert and toast.

If Figma MCP is connected, inspect available design tokens and components, map them into the token system, and record the mapping. If it is not connected, continue with the internal design system and document the optional sync flow. Do not block.

---

# TECHNICAL STACK

Use current stable versions that are mutually compatible. Verify with official documentation before pinning.

## Monorepo

Use a simple workspace monorepo:

```text
/apps/mobile        Expo React Native application
/apps/web           Public landing page
/packages/domain    Framework-free domain logic
/packages/ui        Shared design tokens and compatible primitives
/packages/config    Shared tooling configuration
/supabase           Migrations, seed and Edge Functions
/docs               Architecture, decisions and runbooks
```

Do not add a monorepo tool unless it materially improves the build. npm workspaces are sufficient by default.

## Mobile

- React Native with Expo and Expo Router.
- TypeScript strict mode.
- TanStack Query for server state.
- A lightweight local persistent cache compatible with Expo.
- React Hook Form plus Zod.
- Expo Notifications.
- Expo Image Picker / Camera and Document Picker.
- Development builds for native modules.

## Web

- Next.js with TypeScript.
- Static-first landing page.
- Deployable to Vercel.
- No authenticated product dashboard.
- Playwright smoke test.

## Backend

- Supabase Postgres.
- Supabase Auth.
- Supabase private Storage.
- Supabase Edge Functions.
- SQL migrations committed to Git.
- Row-Level Security on every user-owned table.

## AI

- Server-side provider adapter only.
- Default provider can be Claude, but the application must support swapping providers without feature changes.
- Small, economical model by default.
- Strict JSON output parsed by Zod.
- Never expose provider keys in the mobile or web client.

## Payments

- RevenueCat adapter for Apple App Store and Google Play subscriptions.
- `plus` entitlement.
- Mock purchase mode for local development.
- Restore purchases.
- Do not claim that a purchase works until store products and credentials have actually been configured and tested.

---

# GLOBAL DATA RULES

1. Store money as `{ amountMinor: integer, currency: ISO-4217 }`.
2. Never store monetary values as floating-point numbers.
3. Use a currency exponent table; do not assume every currency has two decimals.
4. Store expiry as a calendar `DATE`, not as a timestamp.
5. Store the item's IANA timezone separately.
6. Resolve reminders to UTC instants only at scheduling time.
7. Never calculate calendar days with millisecond arithmetic.
8. Use ICU formatting for locale-sensitive display.
9. All strings pass through i18n from the first commit.
10. Ban visible string literals in JSX through linting where practical.
11. Ambiguous numeric dates are never silently guessed.
12. Country packs are JSON keyed by ISO-3166 alpha-2.
13. Adding a country must not require editing application logic.
14. Test half-hour, 45-minute, +14 and -11 timezones.
15. Test RTL and pseudo-localisation.

---

# COUNTRY PACK CONTRACT

Each country pack must include:

```json
{
  "country": "MY",
  "defaultCurrency": "MYR",
  "defaultLocale": "en-MY",
  "starterItems": [],
  "categories": [],
  "defaultQuietHours": { "start": 21, "end": 8 },
  "publicHolidayCalendar": null
}
```

Create initial packs for:

- Malaysia;
- Singapore;
- United Kingdom;
- United Arab Emirates;
- India.

The starter obligations must use generic, non-advisory labels. Include appropriate long lead times for identity and immigration documents.

---

# DATABASE

Create migrations for at least:

- `profiles`;
- `items`;
- `item_events`;
- `reminders`;
- `documents`;
- `extractions`;
- `subscriptions`;
- `usage`;
- `push_tokens`;
- `analytics_events`.

## Required item fields

- `id`;
- `user_id`;
- `title`;
- `category`;
- `provider`;
- `reference_number`;
- `expires_at` as date;
- `timezone`;
- `amount_minor`;
- `currency`;
- `renewal_cycle`;
- `cycle_months`;
- `anchor_day`;
- `reminder_offsets`;
- `status`;
- `source`;
- `extraction_id`;
- `country_pack_key`;
- `document_id`;
- `notes`;
- timestamps.

## Security

Enable RLS on every user-owned table. Create explicit select, insert, update and delete policies. User A must never access User B's rows. Private documents must be addressed under a user-owned path and served only through short-lived signed URLs.

Add adversarial integration tests for cross-user reads, updates and deletes.

---

# DATE AND RECURRENCE ENGINE

This is the highest-risk code in the application. Put it in `/packages/domain`. It must have no React, Expo, Supabase or network imports.

## Required behaviour

- Month-end clamping.
- Original anchor-day preservation to avoid permanent drift.
- Leap-year handling.
- Monthly, quarterly, annual, biennial and custom-month cycles.
- Repeated advancement when a very old item is marked renewed.
- A bounded safety loop.
- Category-specific reminder offsets.
- Dropping reminder dates already in the past.
- Deduplicating reminders that land on the same local calendar day.
- Quiet-hour adjustment forward, never backward.
- DST spring gaps and autumn overlaps.
- Timezone travel prompt, never silent profile changes.
- Idempotent reminder generation and sweep.

## Test-first rule

Write tests before implementation. Include named test cases and property-based tests. At minimum, test:

- 31 January plus one month in leap and non-leap years;
- 31 January to February to March without anchor drift;
- 29 February plus 12 months;
- southern and northern hemisphere DST;
- Asia/Kolkata and Asia/Kathmandu;
- Pacific/Kiritimati and Pacific/Niue;
- long-lapsed items;
- one-off items;
- multiple offsets landing on one day;
- repeated sweep execution without duplicate notifications.

Never use `offsetDays * 86400000`.

---

# REMINDER SYSTEM

## Product rules

- Maximum one user-facing digest per user per local day.
- Notification contains what, when, amount and action.
- Inline actions prepare Mark renewed, Snooze and View.
- Respect quiet hours.
- Stop escalation after the final overdue notice.
- Default ladder varies by category.
- Identity documents can start 180 days ahead.
- Low-value subscriptions may begin 7 days ahead.

## Server architecture

Materialise reminder rows when an item is created or changed. A scheduled Edge Function queries indexed pending reminders, verifies the parent item remains active, batches by user, dispatches through a notification adapter, updates status and writes an event.

The sweep must be idempotent. Provide a mock notifier and a production adapter boundary.

Add health monitoring documentation for the sweep because silent failure means the product is not performing its core job.

---

# AI EXTRACTION

AI has exactly one product responsibility: turn unstructured input into a candidate item.

## Input preprocessing

- Strip HTML.
- Strip quoted replies.
- Strip signatures.
- Strip legal boilerplate.
- Remove trackers and unnecessary URLs.
- Search for date-like, currency-like and renewal-keyword regions.
- Select compact text windows around relevant signals.
- Hard-cap input length.
- Hash the processed content.
- Reuse a previous extraction for an identical per-user hash.

## Required output

```json
{
  "title": "Car insurance",
  "expiresAt": "2027-10-14",
  "dateAmbiguous": false,
  "alternateDate": null,
  "amountMinor": 184000,
  "currency": "MYR",
  "category": "insurance",
  "renewalCycle": "annual",
  "provider": "Example Provider",
  "referenceNumber": "AX-88213",
  "confidence": 0.91,
  "fieldConfidence": {
    "expiresAt": 0.95,
    "amountMinor": 0.88,
    "referenceNumber": 0.72
  }
}
```

The model must not calculate an expiry from an issue date and duration. Return the source facts and let domain code calculate.

## Fallbacks

- Run deterministic regex extraction before the model.
- Cross-check model and regex results.
- If they disagree, highlight the field.
- Timeout into manual confirmation.
- Retry malformed JSON no more than once.
- On schema failure, discard the result.
- On low confidence, flag all uncertain fields.
- On outage or quota exhaustion, preserve the captured document and offer manual entry.

## Cost controls

- Log model, input tokens, output tokens and estimated cost.
- Use server-side per-user monthly quotas.
- Free default: 15 extraction actions per month.
- Plus fair use: 200 extraction actions per month.
- Rate-limit inbound capture per user.
- Never reprocess the same hash.

---

# EMAIL AND DOCUMENT CAPTURE

Create a provider-neutral inbound email adapter.

The personal address format can be represented as `<random-token>@in.<configured-domain>`, but do not require the real domain for local completion.

## Security requirements

- Token at least 16 random bytes.
- User can rotate it.
- Generic rejection for unknown tokens.
- Attachment size and MIME allow-lists.
- Never execute or render untrusted HTML.
- Strip content before extraction.
- Rate-limit and suspend obvious abuse.
- Prefer SPF/DKIM information when the provider supplies it.

## Documents

- Private bucket.
- User-owned paths.
- Hash deduplication.
- Short-lived signed URLs.
- Opt-in keep-document toggle.
- Default option can be `Extract and delete original`.
- Full deletion during account deletion.

Build a local fixture-based email route so the entire flow can be demonstrated without an email provider.

---

# SUBSCRIPTIONS

Plans:

## Free

- 10 active items.
- Full manual entry.
- Full core reminders.
- Export.
- Limited extraction quota only if configured.

## Plus

- Unlimited active items.
- Email forwarding.
- Photo and file extraction.
- Document storage.
- Expanded extraction quota.
- Advanced export.
- Future household sharing entitlement.

Trigger the paywall only at demonstrated need:

- adding item 11;
- attempting email forwarding;
- attempting stored document capture.

Create a `PurchaseService` interface, a `MockPurchaseService`, and a `RevenueCatPurchaseService` skeleton. Create the UI, entitlement checks, restore-purchases flow and webhook/edge-function architecture. Do not pretend store products exist.

---

# PRIVACY AND SAFETY

- Minimise stored data.
- Do not log document content, extracted text, policy values or reference numbers.
- No advertising SDKs.
- No cross-app tracking.
- First-party analytics only.
- Region-aware deployment documentation.
- In-app plain-English privacy summary.
- Real export.
- Real account deletion across DB and storage.
- Model processing disclosure.
- Subprocessor register template.
- Incident-response runbook.
- Explicit boundary: Renewly states dates and stored facts. It does not provide financial, insurance, tax, legal, immigration or medical advice.

---

# ANALYTICS

Instrument these first-party events:

- onboarding_started;
- onboarding_completed;
- country_detected;
- starter_items_selected;
- first_item_added;
- item_added with source;
- item_count_reached at 5, 10 and 20;
- extraction_started;
- extraction_succeeded;
- extraction_corrected by field;
- extraction_failed by reason;
- reminder_scheduled;
- reminder_sent;
- reminder_opened;
- reminder_acted with action;
- item_renewed with days-before-expiry;
- item_snoozed;
- item_deleted;
- free_limit_hit;
- paywall_viewed with trigger;
- subscription_started;
- subscription_cancelled;
- export_used;
- notification_permission result;
- account_deleted.

Primary product metric: reminder actions divided by reminders delivered.

Primary value metric: items renewed before expiry.

Do not build a complex analytics dashboard. Document the five weekly metrics in `METRICS.md`.

---

# TESTING

## Unit tests

Concentrate on the domain package:

- recurrence;
- calendar arithmetic;
- reminder generation;
- urgency grouping;
- money conversion and formatting;
- locale date handling;
- validation;
- quotas;
- extraction preprocessing.

## Integration tests

- RLS cross-user attacks;
- mark-renewed transaction;
- reminder replacement;
- idempotent sweep;
- extraction schema and fallback;
- document signed URLs;
- account deletion cascade;
- entitlement enforcement.

## Mobile smoke preparation

Provide a Maestro or equivalent flow for:

1. Launch.
2. Complete onboarding.
3. Add a manual item.
4. Verify urgency group.
5. Open the item.
6. Mark renewed.
7. Verify advanced date.

## Web

Use Playwright for:

- landing page loads;
- primary CTA works;
- responsive layout;
- privacy page accessible;
- no blocking console errors.

## Quality gates

The build cannot be marked complete unless:

- typecheck passes;
- lint passes;
- domain tests pass;
- integration tests pass or are explicitly credential-blocked;
- web smoke test passes;
- no secrets are committed;
- migrations apply cleanly to a fresh local database;
- seed succeeds;
- core mobile screens render with demo data;
- `README.md` contains exact local start steps.

---

# LANDING PAGE

Build a focused web landing page.

## Headline

**The renewals you forget are costing you more than you think.**

## Subheadline

**Renewly keeps every insurance policy, warranty, licence, permit and subscription in one place, and warns you early enough to act.**

## Required sections

1. Hero and early-access CTA.
2. Realistic Renewly list preview.
3. Three simple capture methods.
4. Cost-of-missing examples without unsupported numeric claims.
5. Privacy and neutrality.
6. How reminders work.
7. Free and Plus comparison.
8. FAQ.
9. Country-specific starter checklist links generated from country-pack data.
10. Privacy and terms placeholders clearly marked for legal review.

Do not create fake testimonials, fake ratings, fake download counts or fake press logos.

---

# REPOSITORY DOCUMENTATION

Create and maintain:

- `README.md`;
- `ARCHITECTURE.md`;
- `DECISIONS.md`;
- `NOT_BUILDING.md`;
- `BUILD_LOG.md`;
- `BLOCKERS.md`;
- `SECURITY.md`;
- `PRIVACY.md`;
- `METRICS.md`;
- `RELEASE_CHECKLIST.md`;
- `APP_STORE_COPY.md`;
- `RUNBOOK_REMINDERS.md`;
- `.env.example` files with descriptions and no secrets;
- repository-level `CLAUDE.md` with the architecture and guardrails Claude must obey in future sessions.

---

# IMPLEMENTATION SEQUENCE

Execute continuously in this order.

## Phase 0: Inspect and plan

1. Inspect the repository and connected tools.
2. Create `ARCHITECTURE.md`, `DECISIONS.md`, `NOT_BUILDING.md`, `BUILD_LOG.md` and `CLAUDE.md`.
3. Create a build checklist with pass/fail gates.
4. Continue automatically.

## Phase 1: Scaffold

1. Initialise workspace.
2. Scaffold mobile and web apps.
3. Configure strict TypeScript, lint, formatting and testing.
4. Create shared domain and UI packages.
5. Initialise Git if needed and make a logical baseline commit.

## Phase 2: Domain first

1. Define Zod schemas and TypeScript types.
2. Write date-engine tests first.
3. Implement recurrence, reminder generation, urgency and money modules.
4. Add property-based tests.
5. Commit when green.

## Phase 3: Backend and security

1. Write migrations and seed.
2. Enable RLS and policies.
3. Add cross-user tests.
4. Create storage policies and signed URL service.
5. Create local Supabase instructions.
6. Commit when green.

## Phase 4: Mobile core

1. Build token system and shared components.
2. Build auth.
3. Build onboarding and initial country packs.
4. Build list, item creation, detail and mark-renewed.
5. Add offline cache and optimistic updates with rollback.
6. Build all states.
7. Commit when green.

## Phase 5: Reminder system

1. Materialise reminders.
2. Implement idempotent sweep.
3. Build notifier adapters.
4. Add local debugging time-travel harness.
5. Register push tokens behind a feature flag.
6. Commit when green.

## Phase 6: Global quality

1. Move all strings into i18n.
2. Add pseudo-locale.
3. Verify light, dark, large text and RTL.
4. Validate five country packs.
5. Commit when green.

## Phase 7: Capture and AI

1. Build camera and file capture.
2. Build document extraction pipeline.
3. Build provider-neutral inbound email flow and local fixture route.
4. Implement regex extraction.
5. Implement AI adapter, mock adapter and schema validation.
6. Build mandatory confirmation.
7. Add cost and accuracy telemetry.
8. Commit when green.

## Phase 8: Purchases and privacy

1. Build plan limits and paywall.
2. Build purchase-service interfaces and mock purchase flow.
3. Build RevenueCat adapter skeleton and configuration docs.
4. Build export, privacy and deletion.
5. Commit when green.

## Phase 9: Web and distribution

1. Build landing page.
2. Add metadata, social preview placeholders and country checklist pages.
3. Add Playwright tests.
4. Add Vercel configuration.
5. Write store listing and launch assets text.
6. Commit when green.

## Phase 10: Review and hardening

1. Run code review for architecture drift and security issues.
2. Search for `any`, unchecked casts, date millisecond arithmetic, money floats, string literals in JSX, hardcoded colours, exposed secrets, direct Supabase calls in UI, and swallowed errors.
3. Fix all critical and high-confidence issues.
4. Run typecheck, lint and tests.
5. Produce the final implementation report.

---

# DEFINITION OF 80% COMPLETE

The repository is 80% complete when all of these are true:

- A new developer can clone and start local development from the README.
- The mobile app launches with seeded data.
- Authentication has a working local or configured flow.
- Onboarding, manual item creation, grouped list, detail and mark-renewed work end to end.
- The domain date engine is heavily tested.
- Supabase schema, RLS and seed exist.
- Reminder rows generate correctly and the sweep is testable with a mock notifier.
- Five country packs and i18n infrastructure exist.
- Photo/file capture can reach confirmation through a mock or real extractor.
- Email capture has a local fixture flow and a production adapter boundary.
- Privacy export and deletion are implemented or fully testable locally.
- Free limits and the mock Plus entitlement work.
- The landing page runs and passes its smoke tests.
- Documentation identifies every external credential and every remaining production step.

The remaining 20% may include:

- real store-product configuration and approval;
- actual production push credentials;
- production inbound-email DNS and provider configuration;
- final legal review;
- store screenshots and submission;
- final production monitoring credentials;
- real user validation and copy refinement.

Do not count external approval as unfinished application code.

---

# FINAL RESPONSE FORMAT

At the end of the run, provide:

1. What was built.
2. What works locally.
3. Test results.
4. Architecture decisions.
5. External blockers requiring the founder.
6. Exact commands to run mobile, web, Supabase and tests.
7. The remaining 20%, prioritised.
8. Security and privacy warnings.
9. The next single recommended action.

Do not say merely "done." Provide evidence from commands and tests.

---

# START NOW

Begin by inspecting the repository. Create the architecture and guardrail documents, then continue immediately through all ten phases. Do not pause for approval unless an irreversible external action or missing credential makes continuation impossible.

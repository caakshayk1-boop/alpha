# Renewly review v2

Belivune-inspired redesign is deployed. [Release notes](docs/REVIEW_V2.md). Live review: https://renewly.askakshay.workers.dev/. Requested custom domain is attached but public DNS remains unresolved; see the release notes for the exact remaining setup.

# Live review update — 12 November 2026

The supplied handoff is now a deployable local notebook review. Open https://renewly.askakshay.workers.dev/app/ (custom domain configured: https://renewly.askakshay.com). Build/deploy instructions: [deploy/README.md](deploy/README.md). Native release path: [docs/NATIVE_RELEASE.md](docs/NATIVE_RELEASE.md). This is not yet a production cloud service or an App Store release. The original handoff below is retained as historical context; current evidence is appended to `docs/VERIFICATION.md`.

# Renewly

**Renewly exists to stop people losing money to dates they forgot.**

A separate, runnable development workspace. The existing Alpha app outside this folder is unchanged. This is a local-first MVP plus backend implementation, **not a production-complete or store-released app**.

## Start

Node 22.13+ and npm are required. From `renewly/`:

```sh
npm ci
npm run dev:mobile
```

For a browser preview of the same mobile UI:

```sh
npm run web --workspace=@renewly/mobile
```

Expo prints the actual URL (normally http://localhost:8081). Native testing uses a compatible Expo development build; web checks do not prove iOS/Android delivery or accessibility.

Public landing page:

```sh
npm run dev:web
```

Default http://localhost:3100. If occupied, use `npm run dev --workspace=@renewly/web -- --port 3107`.

## What works locally

On `feat/smart-household-os`, Today now includes colorful action/space filters, exact dates, factual weekly history, review-only Autopilot and a guided weekly reset. Sharing, real notifications and OCR remain unavailable. Detailed evidence and remaining gaps: `docs/superpowers/EXECUTION_STATUS.md`.

- Region selection with five starter packs: Malaysia, Singapore, UK, UAE and India.
- Known or unknown dates, manual create/edit/delete, structurally grouped lists and detail/history.
- Anchor-preserving monthly/quarterly/annual/biennial/custom renewal. One-offs require a new date or explicit closure.
- Exact locale-aware money, calendar dates and timezone scheduling; no currency conversion.
- Device-local persisted notebook, dark/light themes and reduced-motion navigation.
- Conservative pasted-text extraction with mandatory confirmation and explicit ambiguity selection.
- Camera/file pickers leading to manual confirmation; **no OCR/PDF reading or upload is implied**.
- JSON/CSV/ICS export and confirmed local reset. Local snooze is history only, not delivered notifications.
- Free local notebook limit of 10 active/incomplete items. Existing records remain editable; no purchase is sold.
- Public static landing page, country checklists and clearly provisional privacy/terms.

The onboarding example is fictional. Subsequent user-entered records are local user data, not described as synthetic. AsyncStorage is not an encrypted vault: use disposable test data until security/device review.

## Configured cloud path (implemented, not live-tested)

Copy `apps/mobile/.env.example` to `apps/mobile/.env.local`; supply your **public** Supabase URL and publishable key. Never put service-role/model keys into public variables.

Apply the backend migrations with Supabase CLI and Docker, configure magic-link redirect URLs for `renewly://auth` and the web preview, restart Expo. Sign in under Settings → Account, then choose **Open cloud notebook**. Demo items are not auto-uploaded.

The mobile cloud adapter reads owned items/events, writes through RLS, calls transactional renewal/snooze/preferences RPCs, reaches server text extraction, and invokes account deletion. Cloud records remain memory-only and online writes wait for server confirmation. Refresh after an uncertain network result; do not blindly repeat renewal actions. Signing out clears cloud records from memory. Returning to local mode restores the separate demo.

Cloud authentication, migrations, RLS, transactions and Edge/Auth integration still need real integration tests; no credentials or backend daemon were available to verify them here. Never call this path production-ready based solely on source or type checks.

## Backend

```sh
supabase start
supabase db reset
supabase test db
supabase functions serve
```

Requires Supabase CLI and a running Docker daemon. These database commands were **not executed** during this build. See `supabase/BACKEND.md` for policies, endpoints, gateway contracts and limitations.

Reminders use a durable outbox with one logical provider attempt per user/local-day digest, leases and ambiguous outcomes. Real push gateway, registration and a trusted backend scheduler are not configured. No desktop Automation or OS cron entry was created. Provider acceptance is not proof of device delivery.

## Checks

```sh
npm test
npm run typecheck
npm run lint
npm run build:web
npm run build:mobile-web
npm run test:e2e
npx playwright test --config playwright.mobile.config.ts
deno test --allow-env supabase/tests
deno lint supabase/functions supabase/tests
```

Install Chromium if needed: `npx playwright install chromium`. Domain tests include 4,000 generated property cases. Mobile browser smoke covers local CRUD, renewal, persistence and ambiguity confirmation. The native Maestro flow is supplied but unrun.

## Where to continue

Full launch/documents index: `LAUNCH_PACK_INDEX.md`. Updated Bible: `docs/RENEWLY_BLUE_BOOK_V2.md`. Build-to-launch orchestration: `CLAUDE_CODE_BUILD_TO_LAUNCH.md`. Original user-supplied PDF and Markdown are preserved under `docs/source/`.

- `CLAUDE_CODE_FINAL.md`: final Claude Code continuation instructions.
- `ARCHITECTURE.md`: boundaries and correctness decisions.
- `BLOCKERS.md`: external setup and unfinished application integrations.
- `RELEASE_CHECKLIST.md`: evidence required before launch.
- `docs/VERIFICATION.md`: actual command outcomes.

Global-ready architecture is not worldwide legal clearance or complete translations. No deployment, store submission, real purchase, DNS change, live email receipt or push delivery occurred.

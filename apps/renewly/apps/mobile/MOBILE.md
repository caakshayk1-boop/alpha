# Renewly mobile

Expo Router + React Native, Expo SDK 57. Light “Paper” and dark “Ink” use shared tokens, scalable text, logical alignment, 48pt buttons, labelled fields, and reduced-motion navigation. English catalogue: `src/i18n/en.ts`. Five region defaults are suggestions, never document date interpretations.

## Run

From the `renewly` workspace, after the coordinator installs npm workspaces:

```sh
npm run start --workspace @renewly/mobile
npm run web --workspace @renewly/mobile
npm run typecheck --workspace @renewly/mobile
npm run export --workspace @renewly/mobile
```

Native: use an SDK 57-compatible Expo Go or development build. Notification permissions, document/image pickers and secure storage need real-device verification. Use Node compatible with Expo SDK 57 / React Native 0.86 (Node 22.13+ recommended).

## Local flow

Onboarding explicitly opts into a local synthetic demo, chooses a region, optional starter chips and nullable unknown dates. One labelled fictional example is included. No currency aggregation is shown. List uses the domain’s five structural groups. Add/edit validates the domain schema and exact locale money parser. Detail supports recurrence-aware renewal, explicit closure of dated one-offs, local snooze history, confirmed deletion and history. A one-off replacement is an explicit date edit; recurrence never guesses dates.

Capture uses real camera/library/file pickers. OCR is unavailable: files are **not read or uploaded**; the app records only the source label and does not persist picker URIs. Pasted text calls the domain extractor locally. All candidates require editable review and a check against the source; ambiguous numeric dates require a selected interpretation before saving. A draft disappears on restart; it is never auto-persisted. Settings offers theme, default currency, confirmed profile timezone changes, permission-only notifications, JSON/CSV/all-day ICS export and confirmed reset. CSV cells neutralize formula prefixes. Exported documents contain user-entered details.

## Boundaries

- `src/data/store.tsx`: versioned, validated AsyncStorage demo envelope; serialized persistence; storage failure never reports saved. Invalid hydration is blocked until explicit reset. There is no cloud write queue or sync claim.
- `src/data/items.ts`: form-to-domain conversion, UUIDs and synthetic starters.
- `src/adapters/auth.ts`: configure **public** `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; native sessions use Expo SecureStore, PKCE and app lifecycle refresh. Configure `renewly://auth` (and your web callback) in Supabase’s allowed redirects. Use matching magic-link templates that return a PKCE code. Web sessions and PKCE verifier use tab-scoped `sessionStorage`, which is browser-script-accessible and not equivalent to native secure storage; open the callback in the original tab. Credentials or OTPs are never collected in chat.
- `src/adapters/notifications.ts`: optional OS permission only, requested from Settings after onboarding. **No notifications scheduled or push delivery configured.** Production delivery requires the backend durable digest/outbox. A snooze is an honest local event only.
- Plus billing is unavailable and cannot grant an entitlement. Email import, OCR, document storage and offline cloud sync are unavailable. Signing in does not migrate the demo. Explicit Settings → Open cloud notebook uses `src/adapters/notebook.ts` for server reads/writes, renewal/snooze/preferences RPCs, text extraction and account deletion. Cloud data remains memory-only. This path is implemented but real Supabase integration tests remain blocked.
- `src/adapters/export.ts`: JSON full history, CSV summary, dated open all-day ICS events. Native cache file is removed after share sheet closes. Sharing does not confirm recipient delivery.

## Verification

`.maestro/smoke.yaml` covers onboarding, unknown-date creation and mandatory ambiguous extraction review. Run against an installed native development build:

```sh
maestro test apps/mobile/.maestro/smoke.yaml
```

Real device, reduced-motion/RTL screen-reader behavior, native auth callback, OS permission denial, pickers and sharing remain separate manual gates. No mobile store build, purchase, OCR or delivery outcome is implied by a web export.

## Version sources

- npm `expo/latest` resolved to `57.0.26` on 2026-10-05.
- https://raw.githubusercontent.com/expo/expo/sdk-57/packages/expo/bundledNativeModules.json (React 19.2.3, RN 0.86.3, matching Expo module patch lines).
- https://docs.expo.dev/router/installation/ (router entry, Metro web and required dependencies).

No Next.js files are used or changed by this workspace.

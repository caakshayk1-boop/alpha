# Belivune pre-launch audit — 19 November 2026

Scope: `https://belivune.askakshay.com`, the Belivune web source/build, deployment configuration, CI, local storage, and iOS packaging. Other products were not modified. The supplied review was treated as a list of hypotheses, not verified evidence. The initial instruction to audit without edits was followed by the explicit instruction to implement the supplied fixes; baseline evidence was captured before implementation.

**Verdict: suitable for continued review; not cleared for unrestricted public launch or App Store submission.** Public support email and legal operator remain open at the owner's explicit request. Monitoring/alert ownership, an actual production rollback drill, native-device QA, and jurisdiction-specific legal review are also unresolved.

`PASS` means the stated test passed within the documented scope. `FAIL` means a requirement is currently unmet. `NOT VERIFIED` means the available evidence cannot establish it. A passing automated test is not a claim about every browser, physical device or assistive technology.

## Baseline and corrections to the supplied review

Baseline evidence: [browser results](audit-2026-11-19/browser.json), [six Lighthouse summaries](audit-2026-11-19/lighthouse-summary.json), [raw Lighthouse reports](audit-2026-11-19/baseline-lighthouse.zip), [credential scan](audit-2026-11-19/secrets.json), [independent chart reference](audit-2026-11-19/swiss-reference.json).

- Baseline: 60 app route/width checks at 360, 390, 430, 768 and 1440px found no horizontal overflow. Light/dark axe checks on the 12 original routes found no violations. This did **not** cover all result states or the homepage; expanded checks subsequently found homepage contrast/overflow issues.
- `/terms`, `/help`, `/favicon.ico`, `/apple-touch-icon.png` and `/sitemap.xml` returned 404. The app's unknown hashes silently rendered Today. The new version supplies the public pages/assets and a recoverable app not-found screen.
- Manual latitude/longitude already existed; the review's “no lat/long entry” claim was incorrect. The controls were hidden in a disclosure. They are now expanded and usable even when the place list fails.
- The original list was 131 cities globally, including 8 in Malaysia—not only 8 cities overall. The updated list is a dated GeoNames snapshot with 34,246 places across 244 country/territory codes; per-country files load on demand. The small built-in list remains an offline fallback.
- **Cancer is correct.** For 15 June 1990, 09:30 local, Kuala Lumpur, latitude 3.14° N, longitude 101.69° E: UTC is 01:30; Swiss Ephemeris 2.10.03 gives ascendant 116.449837257° (Cancer 26.449837°). Belivune gives 116.449844963°, a difference below 0.00001°. Capricorn is approximately the opposite horizon. The calculation engine was preserved and this exact case added to regression tests.
- Competitor traffic/prices and the proposed rebuild were not independently verified or adopted. No Pro plan, trial, subscription, compatibility prediction, Panchang or checkout was added.

## 1. Product and content

| Requirement | Status | Evidence and limits |
|---|---|---|
| Main promised flow, new user, end to end | PASS | `tests/launch.mjs`: choose/edit a step, check in, record helpfulness/mood, calculate chart/numbers, draw tarot, save purpose/journal, export/restore/delete. Interaction journeys run at 390 and 1440px. |
| No stale fabricated prices, dates or figures | PASS | `src/index.html` removes Aisha, the fixed October date and unexplained 179; the phone is explicitly an interface preview. No prices or checkout. `src/places/mode.json` records source/retrieval/dataset dates and actual counts; `tests/places.cjs` reconciles all records. Mathematical constants and release dates are intentional, not live market data. |
| Internal links, images, 404s and empty-state guidance | PASS | `tests/release.mjs` checks public pages, metadata, real 404 status and branded body; `tests/launch.mjs` checks zero-result journal search, failed-place guidance and image/page rendering. `/help`, `/terms`, `/privacy`, `/contact`, `/birth-chart`, `/numerology`, `/tarot`, `/breathing`, `/journal` are real HTML URLs. |
| All external links remain available | NOT VERIFIED | `audit-2026-11-19/external-links.json`: five cited sources returned 200; People.com returned 403. This is not proof that the article is dead, nor proof it is accessible to every user. No replacement source was fabricated. |
| Copy, arithmetic, dates and summary totals reconcile | PASS | `tests/engines.cjs` covers numerology arithmetic, time-zone/DST handling and independent ephemeris fixtures. `tests/store.cjs` covers activity counts; `tests/places.cjs` verifies 34,246 rows and 244 country files. Chart actions/cautions are deduplicated. This is a technical/copy check, not native-language editorial certification. |
| Complete translation and native editorial review | FAIL | Navigation/new interface strings exist in all six dictionaries (`tests/i18n.cjs`), but some forms and long-form content remain English. `src/js/content.js` Help explicitly describes this limit. Native-speaker review has not occurred. |
| Disclaimers visible beside decisions | PASS | `src/js/lenses.js`: chart form and report, numerology and tarot carry local disclaimers. `src/js/app.js` breathing dialog includes stop/comfort guidance. No medical/financial prediction or outcome guarantee is offered. |

## 2. Functionality

| Requirement | Status | Evidence and limits |
|---|---|---|
| Every button/form/search/filter/sort/tab/link on desktop/mobile | NOT VERIFIED | Substantial control coverage is in `tests/launch.mjs`, `tests/release.mjs` and `audit-2026-11-19/extra.json`, including chart/profile, tarot/explorer, journal/search, settings, six languages, install guidance, keyboard draw and undo. Exhaustive OS printing, file pickers, audible sound, haptic hardware and every control/device permutation are not verified. No sort UI exists. Print invocation is tested with a browser stub after removing the CSP-blocked inline handler. |
| Sign-up, sign-in, logout, reset, delete-account | PASS | Not applicable: there are no accounts, authentication endpoints or sessions. `src/js/store.js` is local state; Settings offers deletion of device data rather than a misleading “delete account.” |
| Offline, bad input, empty results, storage and source failures | PASS | `tests/launch.mjs`: offline relaunch/cached country lookup, invalid time, unknown time and empty search. `extra.json`: malformed/foreign uploads, quota rollback, corrupt-state preservation. `resilience.json`: a 503 country response shows manual recovery and a valid manual chart still calculates. `placeFetch` has an eight-second timeout; the calculation form is bound before awaiting the list. No payments or expiring login sessions exist to fail. |
| Fresh cache and existing user | PASS | New browser contexts, persisted reload, stale-tab conflict and backup restoration are exercised by `tests/release.mjs`; v11 migration/key preservation is tested in `tests/store.cjs`. Physical-device migration has not been certified. |

## 3. Design, UX and mobile

| Requirement | Status | Evidence and limits |
|---|---|---|
| 360/390/430/768/1440px layout | PASS | `tests/launch.mjs` records app and public-page layout checks at every requested width. Decorative homepage orbits are contained; real text remains visible. The generated report records individual widths/routes, not just a single desktop screenshot. |
| Clear action hierarchy, consistent spacing/type/colours | PASS | Existing calm identity retained. Today leads with the user's action; each calculator has a named submit action; Help explains recovery. `src/css/app.css` adds 180ms route entry, readable mood labels, prompt scrolling guidance and anchor spacing. This is a reviewed design judgment, not an automated score. |
| Light/dark contrast and colour-independent meaning | PASS | axe checks cover app light/dark views; homepage tag contrast and marquee fades were corrected. Chart aspect lines now use dashed versus solid strokes as well as colour; moods have text labels. Physical colour-vision testing remains unverified. |
| Keyboard, focus, semantics and image alternatives | PASS | Semantic buttons/forms/labels, visible `:focus-visible`, labelled dialogs, keyboard tarot draw and main focus after routing are present/tested. Automated axe passes do not replace VoiceOver/TalkBack certification; those are NOT VERIFIED. |

## 4. Performance

| Requirement | Status | Evidence and limits |
|---|---|---|
| Lighthouse homepage + Today + Birth Chart, mobile/desktop | PASS | Six baseline navigation runs and six release runs are retained with timestamps, LCP, CLS, JS bytes and observed load. Baseline used a warm offline shell; release measurements clear HTTP and SW caches. Do not present the two as an apples-to-apples speed comparison. See the performance appendix. |
| Real-user INP | NOT VERIFIED | Navigation Lighthouse does not establish field INP. TBT is recorded separately and is not renamed INP. No analytics/RUM SDK was silently installed. |
| Compressed/sized images and script weight | PASS | Local PNG/SVG/ICO assets; social image is 1200×630. App scripts defer except the small pre-paint preference script. The heavyweight city snapshot is split by country and excluded from precaching. No UI framework or CDN script was introduced. Some app engines remain eagerly available across app screens; this is reported in JS totals, not claimed as zero unused code. |
| Loading completion and layout shift | PASS | City loading resolves to a list or recovery UI; content no longer starts transparent behind long route transitions. Lighthouse CLS is retained in the appendix. No claim of zero shift under every network/font/device condition is made. |

## 5. Security and privacy

| Requirement | Status | Evidence and limits |
|---|---|---|
| HTTPS, HTTP redirect and valid certificate | PASS | Deployed HTTPS responds successfully under normal certificate verification; HTTP redirects to HTTPS. Final response/certificate evidence is saved with the audit. No `ignoreHTTPSErrors` bypass is used. |
| Secrets in source, bundle and reachable history | PASS | Pattern scan inspected 7,105 reachable Git blobs plus Belivune source/build. No private keys, GitHub/OpenAI/Stripe/Google/AWS credentials found. Two password-pattern matches were clearly synthetic imagegen test fixtures. Values are not reproduced. `secrets.json` records paths/lines. Unknown credential formats, unreachable objects and history not present locally remain NOT VERIFIED. |
| Actual deployed security headers | PASS | Final response evidence checks CSP, nosniff, no-referrer, restricted Permissions-Policy, HSTS and frame denial. HSTS was missing at baseline and was added. The script policy remains `self`; Print/PDF was fixed without enabling unsafe inline scripts. Styles still allow inline declarations because the app uses them. |
| Input/upload validation; no content leakage/logging | PASS | Date/time/coordinates, import schema, size bounds, escaping and quota errors are exercised. A journal containing script syntax renders as text. Network capture of the tested journeys shows no third-party data submissions. No server form or logging of journal/birth input exists. This is not a penetration-test certification. |
| Privacy policy matches collection/storage/sharing | PASS | `src/js/content.js` describes local journal/drafts, optional saved birth profile, host request records, unencrypted backups, native sharing and deletion limits. No analytics/ads/AI endpoint is included. Legal operator/contact completeness is a separate FAIL below. |

## 6. SEO and sharing

| Requirement | Status | Evidence and limits |
|---|---|---|
| Unique public titles/descriptions/canonicals/OG/Twitter | PASS | `tools/seo.mjs` generates metadata per public page with an absolute canonical, share image and card metadata. The private app uses a generic share card and dynamic on-screen title; personal readings are not published as indexed pages. |
| Link-share preview | NOT VERIFIED | Metadata, image URL, dimensions and response type are checked; a preview can be constructed from those tags. Actual WhatsApp/X/Facebook caches and rendering are not verified, and no unsolicited message was sent to test them. |
| Real public URLs and proper 404 | PASS | Feature/help/legal pages are static HTML with clean URLs. Private state stays in the app. `wrangler.belivune.jsonc` explicitly uses `404-page`; missing assets keep 404 status rather than a successful SPA response. Unknown app hashes get recovery choices. |
| Favicon.ico, Apple icon, manifest, robots and sitemap | PASS | Real PNG-backed ICO, 180px Apple icon, existing install manifest and generated XML sitemap. `tools/seo.mjs` keeps preview robots consistent with headers. Core assets are cached in the versioned offline shell. |
| Public search indexing enabled | FAIL | Intentionally disabled for the review deployment while legal/contact/operational gates remain open. `BELIVUNE_PUBLIC_INDEXING=true` enables homepage/features/Help indexing for an explicit launch build; `/app` remains noindex. SEO preparation is not the same as search visibility. |

## 7. Data and backups

| Requirement | Status | Evidence and limits |
|---|---|---|
| Freshness and visible updated dates | PASS | Calculations use the selected birth input and device-local date; no market/session feed is involved. GeoNames snapshot dated 2026-11-18 is displayed beside the city picker; published pages show the actual content review date, 2026-11-19. Snapshot retrieval/source/license are preserved. There is no claim of a continuously refreshed place database. |
| Backup → restore → delete | PASS | Actual download, file upload, confirmation and typed deletion are tested in that order at 390/1440px. The optional birth profile survives JSON restoration; deletion clears it. Text export is explicitly not a restorable backup. |
| Source/API/cron/build failure behavior and alerts | FAIL | Runtime city failure has a manual recovery path, and CI commands fail on errors. No live data API or cron exists. There is no configured uptime/failure alert recipient, and GitHub notification delivery is not verified. Silent-background monitoring must not be implied. |

## 8. Deployment and monitoring

| Requirement | Status | Evidence and limits |
|---|---|---|
| Documented clean production build | PASS | `README.md`: `npm run belivune:build`, or directly `node apps/belivune/tools/build.mjs`; a separate source-only directory built successfully without node_modules. Source is copied before native adaptation; web and native output remain separate. |
| Reproducible committed checkout/release tag | NOT VERIFIED | Belivune additions remain local/uncommitted in the shared repository. A source-export test is not proof that another developer can checkout a published release. A reviewed commit/tag and remote CI run remain release tasks. |
| Staging and production separation | PASS | `wrangler.belivune.staging.jsonc` uses a distinct worker and no production custom domain. Production config binds only `belivune.askakshay.com`. Staging deployment evidence is recorded below. No Alpha/Tripwire route was changed. |
| Deployment/config/redirect/header/cache/cron/CI review | PASS | Reviewed every line of both Belivune Wrangler configs, source `_headers`/`_redirects`, `tools/build.mjs`, `tools/seo.mjs`, `src/sw.js`, native config and `.github/workflows/belivune.yml`. There are no crons/secrets/backend bindings. CI is checks-only, with read-only repository permissions. Observability is explicitly disabled, which is reflected in the monitoring FAIL. |
| New HTML/releases visible; caching correct | PASS | Network HTML revalidates (`no-cache`); service-worker script is `no-store`. Shell versions hash source/template/generated content; activation is explicit to avoid replacing code while writing. Country data caches on successful fetch. Assets are not filename-hashed, so no immutable long-cache claim is made. |
| Written and tested code/data rollback | NOT VERIFIED | `docs/ROLLBACK.md` separates Worker rollback from explicit local JSON restore and warns that older code ignores the new optional birth profile. Backup restoration and clean builds are tested; an actual production rollback drill was not performed on the review site's users. |
| Uptime/errors/failed-job monitoring and pager ownership | FAIL | Neither configured monitors nor a verified alert recipient exist in the supplied deployment. A static deployment and passing CI are not uptime monitoring. Do not clear this item until an owner and tested alert destination are in place. |

## 9. Legal and compliance

| Requirement | Status | Evidence and limits |
|---|---|---|
| Dated Terms/Privacy/Help/Contact/refund information | FAIL | Real dated pages now exist; the Terms explain that no payment/refund process applies. Public support email, legal operator, jurisdiction/age policy and formal legal review remain open by owner instruction. The Contact page plainly says support is not yet open rather than advertising a fictional inbox. |
| No unsupported regulated/guaranteed claims | PASS | Visible copy frames astrology/numerology/tarot as symbolic reflection and breathing as non-medical. No SEBI registration, medical approval, financial advice or guaranteed-return claim was added. Competitor revenue/pricing claims are not used as proof. |
| Cookies/consent match region and privacy claims | NOT VERIFIED | No ad/analytics cookies or tracking SDK in this app; browser-local storage is disclosed. Hosting behavior and jurisdiction-specific consent/age/privacy obligations require legal review. Lack of a cookie banner alone is neither evidence of compliance nor a reason to add a fake consent flow. |

## Native readiness

The iOS bundle uses the same app plus native file sharing, with local assets and an Apple privacy manifest. Web/native data remains separate. An unsigned simulator compilation check is recorded below. Actual iPhone/iPad use, Files import/export, VoiceOver, haptic/audio hardware, signing, App Store metadata and Apple review are **NOT VERIFIED**. An archive or wrapper is not an App Store approval.

## Changes implemented from the supplied suggestions

Fast visible route entry, no nav-pill lag; clearer birthplace coverage and manual coordinates; dated expanded places; explicit 24-hour time/read-back; optional shared birth profile; deduplicated chart copy; Terms/Help/Contact/Privacy; genuine 404s; tarot explorer starts on the draw; breathing timer and opt-in sound; labelled moods; visible journal prompt scrolling; text export; unified FAQ copy; removal of stale example date/name/version-facing copy; production SEO metadata/assets; print-handler CSP fix; preserved current ascendant engine.

## Remaining launch gates

1. Confirm public operator identity, monitored support/privacy contact and legal/jurisdiction/age requirements.
2. Configure uptime and failure monitoring, name an owner, and verify alert delivery.
3. Commit/tag the reviewed source; execute remote CI and a staged code/data rollback drill.
4. Complete native-speaker and real-device/assistive-technology checks, including native sharing, print/audio/haptics.
5. Enable public indexing only when the public launch gates are resolved. Field INP needs actual traffic measurements; no tracker was added without a privacy decision.


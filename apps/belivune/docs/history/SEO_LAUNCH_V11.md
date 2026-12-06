# SEO audit and launch checklist — v11

Private pilot; not public or paid-launch clearance.

## SEO clauses

| Priority / clause | Status | Evidence or next action |
|---|---|---|
| P0 Audience & indexability | Intentional hold | Friend-only authentication is retained. Current pages now declare noindex. SEO cannot acquire public visitors until a separately authorised public launch. |
| P1 Titles & descriptions | Implemented | Distinct app, homepage, trust and audit metadata. Descriptions explain actual reflection features rather than guaranteeing outcomes. |
| P1 Duplicate landing URLs | Implemented | Root, index.html and welcome.html share a root canonical. Public launch still needs a server redirect decision for duplicate entrypoints. |
| P1 Crawler-readable FAQs | Implemented | 22 answers are present in initial landing HTML before JavaScript enhances search and filtering. |
| P1 Social previews | Prepared | Open Graph and social-card metadata reference a local icon. Preview bots cannot see friend-only content; test after public marketing launch. |
| P1 Sitemap & Search Console | Pending public launch | No sitemap submitted. Publish only approved public canonical pages, verify domain ownership and inspect URLs after access changes. |
| P1 Search landing pages | Pending | Astrology, numerology and tarot are hash-based app views, not independent search pages. Build original static educational pages before pursuing those queries. |
| P1 Structured data | Prepared | Basic WebSite JSON-LD on the landing page only. No fabricated ratings, customer reviews, organisation credentials, paid offers or rich-result promises. |
| P1 Mobile performance | Not measured | No Lighthouse or field results available. Measure LCP ≤2.5s, INP ≤200ms and CLS ≤0.1 at the 75th percentile; lab checks do not establish field performance. |
| P1 Accessibility & readability | Partial | Labels, keyboard-native disclosures, focus styling and reduced-motion support exist. VoiceOver/TalkBack, zoom, contrast and real-device layout review remain. |
| P1 Content evidence | Implemented with review due | Public-figure excerpts link to sources. Beliefs, creative work, personal accounts and original suggested actions are distinguished. Review sources before release. |
| P1 Personal data & search | Implemented | Local profile and journal values never populate static metadata or structured data. Keep the app and personal result pages outside the future public sitemap. |
| P1 Links, errors & headers | Partial | Local asset references checked. Auth redirects, 404 status, canonical responses, caching, CSP and other hosting headers need deployment-level review. |
| P2 Global language strategy | Pending | English interface only. Worldwide birthplace data does not make the app translated. Add reviewed locales and hreflang only for real translated pages. |
| P2 Analytics & acquisition | Pending | No analytics installed. Define consent-appropriate activation/return measurement and test one channel before advertising a paid service. |

## Launch gates

| Priority / clause | Status | Evidence or next action |
|---|---|---|
| P0 Public access decision | Blocked | Owner must explicitly authorise public launch. Keep current access until then; ideally separate public marketing from protected app access. |
| P0 Operator, contact & policies | Blocked | Confirm legal operator, support address, target markets, age policy and data practices. Obtain appropriate privacy/terms review; the trust page is a factual preview notice, not final legal terms. |
| P0 Phone & assistive technology QA | Blocked | Test Safari/iPhone, Chrome/Android, desktop keyboard, screen reader, 200% zoom, small widths, font enlargement, motion-off and night mode. |
| P0 Paid subscriptions | Blocked for paid launch | No checkout, entitlements or recurring billing exist. Implement secure billing, cancellation, refunds, tax handling and webhook idempotency before accepting payment. |
| P0 Data lifecycle | Partial | Local profile, journal, growth export and deletion exist. Test quota/unavailable-storage failures and installed-web-app storage. Export has no restore/import or cloud recovery. |
| P0 Security & audience | Partial | Sites access protection retained. Run unauthorised-access tests, dependency review, XSS review, security-header checks and a release security review. |
| P1 Calculation correctness | Tested, scope limited | Automated astro fixtures, DST/unknown-time rules and numerology tests passed in earlier releases. No Vedic forecasts, transits, medical or financial predictions. |
| P1 Personal onboarding | Implemented | Optional preferred name and own-words reminder, context-aware next-step message, editable preferences and data controls. No mandatory profile or inferred personality. |
| P1 Content & licences | Partial | Original text, source links, GeoNames attribution and astronomy licence included. Formal editorial, brand and trademark clearance still needed. |
| P1 Install experience | Partial | Manifest, icons and home-screen guidance exist. Authenticated installation and relaunch need device testing. No native binary, offline support or push notifications. |
| P1 Launch research | Pending | Invite 10–20 consenting testers. Observe first-action completion, birthplace selection, comprehension and voluntary seven-day return. Do not use engagement as proof of wellbeing improvement. |
| P1 Operations & rollback | Partial | Saved Site versions provide code rollback; they do not back up user browser storage. Establish owner, support workflow, incident response, uptime checks and content correction process. |
| P1 Marketing claims | Review gate | Remove guaranteed-success, diagnostic or celebrity-endorsement implications. Show current preview status and distinguish proposed paid features from available services. |
| P2 App store release | Separate future project | Native packaging, store privacy declarations, screenshots, review credentials, payments and device widgets remain future work. A web manifest is not a store submission. |

## Personalisation
Optional name (40 characters) and own-words reminder (160), browser-local. Input lengths sanitised on load; escaped display; save failures roll back state and preserve form. Export/full deletion include profile. Greeting is device-time based; next-step message comes from chosen intention and actual check-in, not analysis of private writing.

## Deployment and indexing transition
Keep current custom audience. Preview noindex is not an access-control mechanism and may not be seen by crawlers behind authentication. Do not promise search exclusion solely from metadata. At public launch, allow indexing only on approved public pages, keep app noindex, add sitemap, validate canonical/redirect choices and remove launch-review/legacy demo links from public marketing. Classic-v6 remains untouched; retain it privately or exclude it appropriately before audience changes.

## References
https://developers.google.com/search/docs/crawling-indexing/block-indexing
https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
https://web.dev/articles/vitals

## Verification limit
Source/static and simulated-DOM verification only. No real-device, live header, Search Console, security penetration or legal compliance certification.

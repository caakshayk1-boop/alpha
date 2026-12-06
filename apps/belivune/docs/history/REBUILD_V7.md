# Belivune v7 — Quiet progress
13 October 2026. Full visual refresh and practical reflection flows.

## Preserved backup
Original saved Sites version 6: appgprj_6acd966426b08191877759f169fb06e7~appgver_1d79105c20748191977c30cdcfbe35b7
Original source: 1c1e6ce3689df03667c00235be40a4ea7112f2fc
Use the saved version and supported deployment workflow for complete rollback. Preserve the current audience when rolling back.
A browsable original-design copy lives at /classic-v6/. Its only intentional functional change is an isolated localStorage key so it cannot overwrite the new state. It begins with its own empty records. It is a comparison copy, not a backup of personal browser data. Export personal records from My Space separately.

## Implemented
Rebuilt marketing site and entire app theme: cream/ink/forest palette, restrained colour panels, readable hierarchy, responsive reflection cards, quieter motion, reduced-motion support. Original code-native line illustrations; no copied competitor assets.
- New purpose compass: three editable questions; saved locally; clear/export/full deletion supported.
- Tarot: 22 Major Arcana names with original upright-only symbolic reflections. Cryptographically random rejection-sampled selection, one saved card for the local day until explicitly cleared. Not a complete 78-card deck, forecast or personalised calculation.
- Seven Small Shifts: seven original action/reflection steps, selectable in any order. No invented completion or efficacy score.
- Insight-to-promise: choose intention, edit action, save transactionally into existing promise/evidence system. Reject replacement where that intention already has today's evidence. Integrated with purpose, tarot, journey and calculated astrology actions.
- Existing astrology/numerology engines unchanged. Journals, preferences and old records remain on the same origin/storage key. New growth state sanitised on load and included in the existing export/delete path.
- Existing owner/friend audience unchanged. Membership still preview-only with no active billing.

## Research references (accessed 13 October 2026)
https://apps.apple.com/us/app/1-club/id1631535570 — assumed user's 1Club reference is Finance With Sharan's 1% Club; accessible product description emphasises plain language and next actions. No signed-in app or screenshot audit performed.
https://www.chani.com/ — reflection/practice alongside astrology.
https://www.thepattern.com/ — plain-language personal themes.
https://www.worldnumerology.com/numerology-app/ — layered readings and explicit free/paid explanation.
https://labyrinthos.co/ — tarot as learning and reflection.
These are inspiration references, not a ranking or endorsement of predictive claims. Interpretations and visual assets in this release are original; no proprietary text/decks reproduced.

## Verification
Existing number, chart, story and simulated-DOM tests pass. Added purpose persistence, tarot draw/reload, action bridge, deletion and quota-failure rollback checks. Static IDs/local assets validated including classic routes. Model checks confirm 22 cards, seven journey steps and unbiased integer draw rejection.
Actual browser QA was not available: the Sites environment has no supported control-browser capability. No browser workaround was installed. Mobile rendering, screen-reader interaction and print output still require actual-device verification. Do not describe this as visually certified or production payment-ready.

## Next
Pilot with current invited viewer. Check the full journey on iPhone/Android, long text and both themes. Add qualified editorial review, especially new tarot and journey text. Keep v6 bluebook as historical baseline; this release note supersedes its statement that tarot and the action bridge are unbuilt. Accounts, billing, cloud sync and native release remain future work.

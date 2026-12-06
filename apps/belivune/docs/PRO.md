# Belivune Pro: tiers, design and open work

Written 19 November 2026. Status: **screens, gating and tests are built. Purchases are not connected.**

## Principle
The daily practice is free and stays free. Pro adds depth. It never locks the user's own writing or data
(journal, export, restore, delete, backup), and it never gates safety or accessibility.

## Tiers (single source of truth: `src/js/pro.js`, `FEATURES`)
| Free | Pro |
|---|---|
| Today, mood, daily path | Full chart story: patterns, make room for, pause before |
| Journal, unlimited; export, restore, delete | Export and print the chart |
| Breathing, daily tarot, purpose | Numerology in depth: meanings, name numbers, 12-month map |
| Birth chart: Sun, Moon, rising, wheel, placements, 30-second reading | Journeys 4 to 7 |
| Numerology: five core numbers, today's takeaway | |
| Journeys 1 to 3 | |
| All languages, reminders, dark mode, offline | |

## Prices (display fallback only)
Yearly $29.99 with a 7-day trial (about $2.50 a month), monthly $4.99. Product ids
`com.askakshay.belivune.pro.yearly` and `.monthly`. The real price must come from StoreKit at runtime
and be created in App Store Connect; the numbers in `PLANS` are examples. Not market-tested.

## How entitlement works
- Stored under its own key `belivune-entitlement`, never inside `belivune-v3`, so a backup or import cannot grant Pro (tested).
- Valid values are `{tier:'pro', source:'storekit'|'preview'}`. Anything else is Free (tested with forged and corrupt values).
- `source:'preview'` is honoured only off-device (the web review build). The iOS app (`capacitor:` scheme) ignores it.
- Locked actions (`printChart`, `exportChart`, `journeyUse` 4+) are guarded in code, not only hidden in the UI (tested).
- `BV.pro.provider` is the hook for purchases: `{purchase(productId) -> {active}, restore() -> {active}}`. Null means nothing can be bought and no button pretends otherwise.

## Not done (needs the owner or Apple)
1. StoreKit 2 provider for iOS (new dependency: a Capacitor purchases plugin or RevenueCat; decide and cost it). Needs an Apple Developer account.
2. Create the subscription group and two products in App Store Connect; localize names; add the subscription screenshot.
3. Verify the transaction on-device with StoreKit 2 (`Transaction.currentEntitlements`) and on app launch and foreground.
4. Test with StoreKit testing in Xcode and TestFlight sandbox: buy, cancel, expire, restore, family sharing choice, refund.
5. Remove or hide the web "Preview Pro" switch before the website is public. It is for review only.
6. Pro strings are English only; the locked teasers do not use the i18n catalog yet.
7. Privacy nutrition label and App Review notes: purchases are handled by Apple; no analytics.
8. Price and trial length are a business decision, not validated.

## App Review note
Free tier works fully without an account or payment. Pro is an optional auto-renewing subscription;
"Restore purchases" is on the Plans screen (Me, then What's included).

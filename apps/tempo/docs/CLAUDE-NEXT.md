# Continue Tempo after this release

Read README.md, docs/LAUNCH-AUDIT.md, docs/ANALYTICS.md, docs/VERIFICATION.md, launch/FACTS-AND-PLACEHOLDERS.md and source first. Keep all launch copy as drafts. Do not post anything.

Run `node --test tests/*.test.cjs`; preview with `python3 -m http.server 8080 --directory dist`. No build/dependency install is required.

Inspect #funnel → Run isolated new-user test funnel. This is local simulation, not Stripe sandbox or App Store sandbox. Preserve every existing beta user's access; existing local profiles are detected before app initialization. Sandbox state changes must not write actual profile data. Replace the existing layered route/global override architecture with a tested single dispatcher before substantial further expansion.

Production work in order: real iPhone Safari testing; qualified exercise-content review; public demo decision; server identity/data migrations; durable grandfathered beta grants; provider test-mode checkout and verified/idempotent webhooks; restore from authenticated server entitlement, never a client boolean; tax/renewal/cancel/refund terms; aggregate consent-aware analytics. Use secure secret configuration, never browser keys. Do not price the demo credit export; define a genuinely useful consumable first.

The $29.99 annual/$3.99 monthly and $1.99 credit examples are proposals only. A config flag does not implement billing. Replace demo receipts with a real adapter after provider/account selection. Failure paths must leave access unchanged; repeated webhook delivery must not duplicate credits or payments. Existing beta users must never be re-paywalled when their session expires or after migration.

Finish with evidence, unresolved decisions and rollback steps. For public posts, replace each placeholder with verified data or explicitly “not measured.” HN requires independently author-written text under its current guidelines. No fake metrics, users, testimonials or claims of flawless native behavior.

# Renewly — launch cost and pricing model

Prepared 2026-10-05. USD, before tax/FX. **Provider figures below were read from official pages; budget ranges and revenue scenarios are planning assumptions, not quotes or promises.** Recheck prices/terms when purchasing. No accounts or subscriptions were purchased here.

## Official baseline

| Item | Published baseline | Caveat/source |
|---|---|---|
| Apple Developer Program | $99/year | Local currency/tax/eligibility may differ; [Apple](https://developer.apple.com/programs/) |
| Google Play registration | $25 once | Identity verification; testing requirements for new personal accounts; [Google](https://support.google.com/googleplay/android-developer/answer/6112435) |
| Supabase Pro | From $25/month | Includes $10 compute credit for one Micro; two Micro projects example $35 total; quotas/overages/tax; [Supabase](https://supabase.com/pricing) |
| Supabase Free | $0 | Projects may pause after a week of inactivity; not the recommended reminder production tier |
| Expo EAS Free | $0 | Published allowance 15 Android + 15 iOS builds, low queue priority, 1K update MAUs; not unlimited |
| Expo EAS Starter | $19/month + usage | $45 build credit; 3K update MAUs included; [Expo](https://expo.dev/pricing) |
| Expo EAS Production | $199/month + usage | Not required merely because Renewly goes live; select based on actual concurrency/MAU needs |
| Vercel Pro | $20/month developer seat + usage | Hobby is personal/non-commercial; use a commercial-appropriate plan; [Vercel](https://vercel.com/pricing) |
| RevenueCat | Free up to $2,500 monthly tracked revenue; then 1% of tracked revenue | Vendor billing base is tracked revenue, not net after store fees; [RevenueCat](https://www.revenuecat.com/pricing/) |

Supabase Pro daily backups currently advertise seven-day retention, not the original Bible's assumed 30 days. Document a separate tested backup policy if 30 days is needed; DB backup does not mean object storage backup. PITR is a paid add-on, not a default guarantee.

## Recommended lean stacks

### A. Local validation, no public reminders promised
Existing computer + local tools + static preview. $0 infrastructure incremental is possible; founder time, AI coding subscription/API and devices are additional. No developer enrollment is necessary just to interview users/show the web preview.

### B. Private real-reminder beta, one market
Supabase paid production + local staging, Vercel Pro for commercial landing, EAS Free if its quotas fit, inexpensive auth SMTP and monitoring. Budget **$60–120/month**, plus store enrollments and domain. This range assumes modest usage; get SMTP/monitoring quotes before committing. Capture/billing may remain off.

### C. Paid capture launch, staging + production
Illustrative recurring budget:

| Line | Monthly assumption |
|---|---:|
| Supabase Pro with two Micro projects | $35 |
| Commercial landing hosting | $20 |
| EAS Starter | $19 |
| Auth + inbound email service allowance | $15–40 |
| Monitoring/backup allowance | $10–30 |
| Model extraction allowance | $10–30 |
| **Subtotal** | **$109–174** |
| 25% operating contingency | $27–44 |
| **Planning budget** | **$140–220/month**, rounded |

Domain **$10–25/year** is an estimate, dependent on TLD/registrar. Store fees first year: **$124 baseline combined**. Store commissions, RevenueCat after threshold, tax, large storage/egress, AI coding tool spend, labor, devices and legal/security review are **not included** above.

Do not buy all services before proving the loop. Keep one production region and local staging until staging parity needs justify another instance. Avoid buying a $199 EAS plan without measuring build/update demand.

## One-off launch envelope

| Cost | Self-build planning range | Treatment |
|---|---:|---|
| Store enrollment + ordinary domain | $134–149 | Verified store fees + estimated domain |
| Legal/privacy/security review reserve | $500–3,000+ | Location/scope dependent; request quotations, not a complete compliance budget |
| Design assets/screenshots | $0–300 | DIY possible; source/code screenshots must be genuine |
| Tester incentives/content experiments | $100–500 | Pay for time, never reviews, ratings or fake opt-ins |
| Test device if needed | Not estimated | Use owned/borrowed supported hardware where possible |
| Development labor and coding tools | Not estimated | Track actual hours/API use; “AI builds it” is not free labor |

With $140–220/month for three months, the above reserve is approximately **$1,154–4,609+**, excluding labor/devices/tax/variable commissions. A cheaper validation run is possible; a document-heavy multi-region launch can cost substantially more.

## Extraction economics: formula, not a vendor quote

Let `E` = extractions/month, `Tin/Tout` = average tokens per extraction and `Pin/Pout` = provider price per million tokens.

`AI cost = E × (Tin × Pin + Tout × Pout) / 1,000,000`.

Illustrative assumptions only: 1,200 input tokens, 150 output tokens, $1/M input and $5/M output → **$0.00195 per text extraction**. At 4,000 extractions/month: **$7.80**, before retries/vision/taxes. This is not a current selected model price. Replace with the provider's current billable rate and real telemetry.

On-device OCR, text-PDF extraction, compact relevant windows, per-user hash dedupe and no model call on app-open are the big cost levers. Paid-user capture quotas are abuse ceilings, not expected average consumption. Reserve quota atomically; measure failed call costs too.

## Storage and traffic: easy to underestimate

10,000 retained documents × 2MB each ≈ 20GB (decimal units). Repeated signed-URL downloads generate egress; hash dedupe and “extract then delete” reduce both risk and cost. Store only with explicit user choice. A free-tier storage number is not a reason to retain passports indefinitely.

## Pricing experiment, not final price

Keep Free + Plus. Example test cells: **$29 / $39 / $49 annual-equivalent** in one reference market, with store-localized prices. These are hypotheses; use interviews/beta demand and store price tiers before selecting. Monthly could be $3.99–5.99 equivalent, tested rather than promised. No lifetime unlimited AI offer.

Current code caps active Plus at 500 items; either change/test this or clearly disclose the cap. Do not promise unlimited while enforcing a hidden cap. Quotas are currently separate per extraction/inbound channel; unify the entitlement contract before displaying “200 captures/month.” Free reminders must remain useful when billing is unavailable or downgraded.

## Break-even and cash timing

For planning, assume $39 annual price, 15% store commission (only if eligible), 3% refund reserve and $2 variable service cost per payer/year. Approximate annual contribution = `39×(1−.15−.03)−2 = $29.98` before RevenueCat fees, indirect tax adjustments and founder labor.

- $1,680/year fixed ops ($140/month) → **57 payers** to cover that cost only.
- $2,640/year fixed ops ($220/month) → **89 payers**.
- At assumed 30% commission instead: contribution ≈ $24.13 → **70–110 payers**.

Do not treat an illustrative 15% as universal store policy; rate depends on program, product, storefront and eligibility. Verify Apple/Google terms before financial decisions. An annual payment can arrive in launch-month batches, but payout delays, tax, refunds and deferred service obligations require cash reserves. Annual price / 12 is an accounting planning view, not guaranteed monthly cash receipts.

## Cost guardrails

- Account-level alerts at 50/80/100% of approved budget; model daily cap and per-user limits.
- Do not let marketing/waitlist pause controls disable the critical reminder worker silently.
- Spike in capture spend → disable capture safely, preserve manual entry/reminders.
- Paid acquisition only after activated-user conversion and paid cohort contribution are observed. Cap CAC against conservative contribution, not aspirational lifetime value.
- Review weekly cost per confirmed candidate, storage per active user, provider failure cost and build minutes. Annual vendor renewals go into Renewly itself.

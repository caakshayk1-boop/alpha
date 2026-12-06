# Renewly — your complete Markdown launch pack

Prepared 2026-10-05. **These documents describe how to finish and launch; they do not claim unfinished features were built or deployed in this documentation pass.** The previous working source remains under `apps/`, `packages/` and `supabase/`.

Downloadable bundle: `Renewly-Launch-Documentation-Pack.zip` contains all project Markdown, the original PDF and recorded dependency audit. **Documentation only—not source code or installed dependencies.** Give Claude the existing repository as well as the instructions.

## Start here

**Lowest-cost route and all scale scenarios:** [docs/launch/MINIMUM_COST_LAUNCH.md](docs/launch/MINIMUM_COST_LAUNCH.md). Android-first local reminders can avoid a recurring backend bill, but require a deliberate approved architecture change and native scheduling work; the existing demo does not deliver reminders.

1. Read [the updated Blue Book](docs/RENEWLY_BLUE_BOOK_V2.md) for the product, user journey, build/launch stages and growth/cost overview.
2. Read [feature backlog](docs/launch/FEATURE_BACKLOG.md) for exactly what is missing and its acceptance evidence.
3. Give Claude Code [CLAUDE_CODE_BUILD_TO_LAUNCH.md](CLAUDE_CODE_BUILD_TO_LAUNCH.md) **in this existing repository**. It orchestrates safe local implementation and approval-gated release; [CLAUDE_CODE_FINAL.md](CLAUDE_CODE_FINAL.md) provides engineering detail.
4. Follow [deployment playbook](docs/launch/DEPLOYMENT_PLAYBOOK.md) and [cost/pricing model](docs/launch/COST_AND_PRICING.md).
5. Use [viral growth experiments](docs/launch/VIRAL_GROWTH_PLAYBOOK.md) after reliability gates—not before.

Recommended sequence: manual reminder beta first; working Plus capture/billing second; household sharing and further markets later.

## Main deliverables

| File | Purpose |
|---|---|
| [CLAUDE_CODE_BUILD_TO_LAUNCH.md](CLAUDE_CODE_BUILD_TO_LAUNCH.md) | Finish remaining code, verify staging, prepare and execute only authorized launch |
| [CLAUDE_CODE_FINAL.md](CLAUDE_CODE_FINAL.md) | Detailed existing implementation/technical handoff |
| [docs/RENEWLY_BLUE_BOOK_V2.md](docs/RENEWLY_BLUE_BOOK_V2.md) | Updated project Bible, implementation-aware journey and strategy |
| [docs/launch/FEATURE_BACKLOG.md](docs/launch/FEATURE_BACKLOG.md) | P0/P1/P2 gaps, recommended additions, mechanisms and acceptance |
| [docs/launch/DEPLOYMENT_PLAYBOOK.md](docs/launch/DEPLOYMENT_PLAYBOOK.md) | Local → staging → production → stores → monitoring/rollback |
| [docs/launch/COST_AND_PRICING.md](docs/launch/COST_AND_PRICING.md) | Official source prices, budgets, unit economics and caveats |
| [docs/launch/VIRAL_GROWTH_PLAYBOOK.md](docs/launch/VIRAL_GROWTH_PLAYBOOK.md) | Three growth loops, ten hooks, four-week experiments and ethics |

## Original Blue Book and source docs — unchanged copies

| File | Purpose |
|---|---|
| [docs/source/Renewly-Blue-Book.pdf](docs/source/Renewly-Blue-Book.pdf) | Your original 94-page Blue Book |
| [docs/source/RENEWLY_ORIGINAL_BIBLE.md](docs/source/RENEWLY_ORIGINAL_BIBLE.md) | Your full original Global App Bible in Markdown |
| [docs/source/ORIGINAL_80_PERCENT_PROMPT.md](docs/source/ORIGINAL_80_PERCENT_PROMPT.md) | Historical build prompt; not evidence of 80% production completion |

Original manuscripts are preserved for reference. Current corrected architecture/verified state takes precedence for code. Provider marketing pages and source documents never authorize automatic deployment, purchase or data sharing.

## The rest of the project Markdown

| File | What it covers |
|---|---|
| [README.md](README.md) | Exact local start commands and implemented boundaries |
| [CLAUDE.md](CLAUDE.md) | Repository coding rules |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Data/API/layer contracts and reliability decisions |
| [DECISIONS.md](DECISIONS.md) | Intentional corrections/trade-offs |
| [NOT_BUILDING.md](NOT_BUILDING.md) | Scope/refusal list |
| [BLOCKERS.md](BLOCKERS.md) | Remaining application and external setup gaps |
| [BUILD_LOG.md](BUILD_LOG.md) | Implementation history, not a launch receipt |
| [SECURITY.md](SECURITY.md) | Security boundaries and unresolved advisories |
| [PRIVACY.md](PRIVACY.md) | Actual data handling and remaining review |
| [METRICS.md](METRICS.md) | Five weekly product/business measures |
| [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) | Checked versus unverified launch gates |
| [APP_STORE_COPY.md](APP_STORE_COPY.md) | Draft, not publish-ready store copy |
| [RUNBOOK_REMINDERS.md](RUNBOOK_REMINDERS.md) | Incident diagnosis/recovery |
| [apps/mobile/MOBILE.md](apps/mobile/MOBILE.md) | Expo screens, adapter setup and native gaps |
| [packages/domain/README.md](packages/domain/README.md) | Pure-domain exported API |
| [supabase/BACKEND.md](supabase/BACKEND.md) | Schema/RLS/RPC/gateway contracts and limitations |
| [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) | Original implementation task breakdown |
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | Recorded 132 domain / 12 Edge / 5 browser checks |

## Paste-ready instruction

```text
Read LAUNCH_PACK_INDEX.md, CLAUDE_CODE_BUILD_TO_LAUNCH.md and CLAUDE_CODE_FINAL.md.
Continue the existing Renewly codebase; do not rebuild it or change the parent app.
Prioritize the safe manual-reminder beta, then capture and billing.
Run real SQL/native/provider gates; do not count mock adapters as production evidence.
Continue authorized local work and record blockers. Ask for approval before paid,
production, DNS, signing or store-submission actions. Never request secrets in chat.
```

## Immediate next actions for the founder

1. Choose the first reachable country/segment and operator contact, confirm budget.
2. Start Docker/install Supabase CLI; ask Claude to run the local migration/adversarial suite first.
3. Obtain/verify store accounts early; arrange physical iOS/Android testing.
4. Complete real reminder delivery before promoting automated capture or paid Plus.
5. Recruit 15 interviewees and 20–50 private testers; actual user feedback can overlap engineering.

Planning budget: a modest paid capture launch roughly $140–220/month in listed assumptions, plus $99/year Apple and $25 once Google, domain, review/labor/devices/taxes/commissions. Read the cost doc before making purchases.

# askakshay family — how to work in this repo

One repository, four sites, each a Cloudflare Worker. Read the product's own docs before editing it.

| Product | Site | Code | Worker config | Product docs |
|---|---|---|---|---|
| Alpha (hub) | alpha.askakshay.com | `src/`, `worker/`, `engines/` | `wrangler.jsonc` | `docs/alpha/` (DESIGN.md, ALPHA_PRO_HANDOFF.md) |
| ApexPro | apexpro.askakshay.com | `apps/apexpro/` | `wrangler.apexpro.jsonc` | `AGENTS.md`, `APEXPRO-ULTIMATUM.md`, root `DESIGN.md`, `apps/apexpro/PRODUCT.md` |
| Rulebook | lockedfree.askakshay.com | `apps/lockedfree/` (own package.json) | `wrangler.lockedfree.jsonc` | `apps/lockedfree/DESIGN.md`, `RUNBOOK.md` |
| Tripwire | tripwire.askakshay.com | `apps/tripwire/` | `wrangler.tripwire.jsonc` | `docs/tripwire/` |

Shared across all four: `configs/family.json` (the one family list), `docs/family/DESIGN.md`.

## Ship path
1. Work on the session's `claude/...` branch in small commits.
2. Run the product's checks (below) before pushing.
3. Open a pull request. CI runs the product's workflow in `.github/workflows/`.
4. The owner merges to `main`, and GitHub Actions deploys (Cloudflare secrets live in GitHub).

"Deploy" means "ready to merge". Never run `wrangler deploy` from a session; cloud sessions have no Cloudflare credentials by design.

## Checks per product
- Alpha: `npm test`, `npm run type-check`, `npm run lint`, `npm run lint:design`, `npm run build`
- ApexPro: `cd apps/apexpro && npm test` (browser suites run in CI)
- Rulebook: `cd apps/lockedfree && npm test`
- Tripwire: `npm run tripwire:test`, `npm run tripwire:types`, `npm run tripwire:lint`

Dependencies are installed by the cloud environment's setup script (root and `apps/lockedfree`). Chromium is preinstalled; browser tests read `CHROMIUM_PATH`.

## Rules for every product
- Missing data stays missing; never estimate or fill a figure. Copy is educational, with no return claims.
- Keep every existing localStorage key and user data.
- Touch only the product the task names. Shared files (`configs/`, `docs/family/`) change only when the task is cross-site.
- Close each session with what changed, what was verified (with commands), and what was left untouched.

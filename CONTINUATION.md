# Platform continuation index

Alpha, Tripwire and LockedFree/Rulebook share this repository. Do not fork or duplicate their production data merely to hand work over.

| Site or service | Start with | Build and data |
|---|---|---|
| [Alpha](https://alpha.askakshay.com/) | [Site inventory](sites/INVENTORY.md), [platform overview](docs/PLATFORM.md) | Alpha site and Worker; generated public signals, rotation, engine and brief feeds are not the upstream data source. |
| [Tripwire](https://tripwire.askakshay.com/) | [Ledger guide](apps/tripwire/ledger/README.md) | `sites/tripwire`, `apps/tripwire`, and `wrangler.tripwire.jsonc`. News has its own `tripwire-data` branch; a default-branch clone is not a complete backup. |
| LockedFree / Rulebook | [Rulebook operations](apps/lockedfree/RUNBOOK.md) | `sites/rulebook`, `apps/lockedfree`, `wrangler.lockedfree.jsonc`. The Rulebook ledger, marks, snapshots and archive are separate from Tripwire. |
| Alpha Telegram | [Bot source](apps/telegram-bot/) | `wrangler.telegram.jsonc`, `telegram-deploy.yml`. Runtime notes and reminders are not Git data. |

- [Data-pipeline runbook](docs/operations/data-pipeline-runbook.md), [release](docs/operations/release-runbook.md), [rollback](docs/operations/rollback-runbook.md).
- Source boundaries: [trading-dashboard](https://github.com/caakshayk1-boop/trading-dashboard) for upstream research artifacts; [Signal](https://github.com/caakshayk1-boop/signal) is a separate mirror/service. The Signal sync workflow was disabled at the inventory check; do not assume it is publishing or turn it back on without a decision.
- Keep broker credentials, Telegram tokens, identities, newsletter subscribers, non-redistributable market data and production database exports out of Git. Record source, permission, schema, trading-session date and freshness; verify historic dates and recent successful workflow runs before calling a feed live.
- For restore, test the repository bundle including the Tripwire orphan branch and runbook checks in staging. No production database or Telegram state was exported for this handoff.

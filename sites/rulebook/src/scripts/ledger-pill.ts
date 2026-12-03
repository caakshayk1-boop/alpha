// The home ledger pill is rendered at build time by calendar age (the family rule in
// packages/ui/freshness.mjs: a close up to three days old is Fresh). The ledger's own cadence is
// stricter — the Data status page judges it per exchange session (apps/lockedfree datastatus):
// when a session whose data is due has passed without a ledger close, the two pages disagreed
// (status said "1 session behind" while the home pill said "Fresh"). Apply the same session
// verdict here, in the visitor's browser like the status page does. Downgrade only: this script
// never upgrades a pill and never touches a figure.
import { verdictOf } from '@rb/datastatus.ts';

const host = document.querySelector<HTMLElement>('[data-ledger-asof]');
const pill = host?.querySelector<HTMLElement>('.pill');
const asOf = host?.dataset.ledgerAsof;
if (host && pill && asOf && pill.dataset.fresh === 'fresh') {
  const v = verdictOf(asOf, Date.now(), 'daily');
  if (v.state === 'behind') {
    pill.dataset.fresh = 'stale';
    for (const node of pill.childNodes) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
        node.textContent = node.textContent.replace(/^\s*\S+/, 'Stale');
        break;
      }
    }
  }
}

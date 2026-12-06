# Reminder incident runbook

Treat wrong dates or silently missing reminders as high priority. Do not fix by replaying every historical reminder.

1. Check last authorized sweep invocation, pending backlog and digest lease states.
2. Distinguish pre-send lease expiry, definite provider failure and ambiguous send/receipt outcome.
3. Inspect item state/timezone/offsets/profile quiet hours with consent; do not log private content.
4. Inspect provider acceptance versus device delivery, token validity and permission state.
5. An ambiguous outcome is not automatically resent. Reconcile provider receipts first.
6. Renew/edit supersedes pending rows; claimed sends may already be in flight and cannot always be retracted.
7. Fix and add a clock-controlled regression; inform affected users with verified facts.

The gateway, scheduler and alert destination are currently unconfigured. Before launch, alert when sweeps are stale beyond 20 minutes and test the alert by disabling a staging invocation. Keep backup-restore and incident contacts in the operator's private configuration, not this repository.

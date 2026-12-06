# Renewly coding rules

Read ARCHITECTURE.md, BLOCKERS.md and CLAUDE_CODE_FINAL.md before changes. Work only inside this directory. Do not replace the unrelated parent Alpha application.

Domain code is pure and receives an explicit clock. Date expiry is a calendar date, never a timestamp. Money is a safe integer plus ISO currency. Never silently select ambiguous dates, auto-save extraction, self-grant entitlements or pretend adapter configuration proves delivery.

Use current official package documentation; for Next read its installed dist/docs first. Keep Expo SDK-compatible dependencies; do not force peer conflicts. Keep secrets out of client bundles and repository files. Preserve separate demo/cloud data and enforce server ownership. Review each diff and run the smallest meaningful tests. Report actual results, unrun gates and uncertain network outcomes.

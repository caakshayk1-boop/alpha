# Decisions

- Approved separate `renewly/` workspace; preserve parent app. No Git initialization, commit, deployment or remote mutations performed.
- Paper/Ink mobile palettes and sage editorial landing page are a deliberate departure from the source's blue/black palette. Content-first, one primary action, monospaced dates and reduced motion remain.
- Incomplete items have nullable dates. Unknown dates are not fabricated to satisfy a schema.
- One-off renewal requires replacement/closure instead of falsely setting expired after renewal.
- Demo is persistent local storage; configured cloud is separate, online-first and memory-only. No automatic demo-to-cloud upload.
- Database owns subscriptions, quotas, events, delivery and document ingestion. Client cannot upgrade itself.
- Free limit counts active/incomplete items; closed items do not consume it. Server Plus currently has a 500-item safety cap pending scaling review; do not sell it as truly unlimited without changing this.
- Extraction/inbound quotas are 15 Free / 200 Plus per UTC month per channel. They are separate reservations, not a combined overall allowance; consolidate before selling capture quotas.
- One durable provider attempt is not exactly-once delivery. Uncertain outcomes stop blind retries.
- Server pre-expiry offsets drop historical instants. Optional overdue follow-ups are +1/+7 days, with no generation beyond +7; empty offsets disable all reminders.
- Direct model, email, billing and notification gateways are blocked rather than simulated as real integrations.
- Expo SDK dependency validation takes precedence over npm's newest optional peers; Reanimated/Worklets are pinned to bundled compatible versions.

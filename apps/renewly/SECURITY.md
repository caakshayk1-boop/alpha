# Security status

Use disposable data until live database/native review. This build is not security-certified.

- Local AsyncStorage is not encrypted. Cloud notebook data is memory-only; native Auth credentials use SecureStore. Web sessions are script-accessible, tab-scoped storage.
- Server policies and composite ownership restrictions exist but have not been exercised against a real database here.
- Private documents have no direct client upload grants. Authenticated server ingestion is unfinished.
- Account deletion has mocked storage-before-Auth tests; real recursive storage/RLS behavior needs verification.
- Source and model text are untrusted. Mandatory confirmation limits accidental writes, not malicious authenticated user behavior.
- No service-role/model/email/push secrets belong in Expo public variables or the landing page.
- Audit on 2026-10-05 reported **30 production-tree advisories: 11 moderate, 19 high**, largely Expo/Metro tooling chains, plus URI decoding dependency exposure. Do not expose Metro to untrusted networks or launch without evaluating reachability and compatible fixes. `npm audit fix --force` proposed an incompatible Expo downgrade; it was deliberately not applied.
- Reports must redact emails, keys, document contents and reference numbers. Notify the operator through its configured private support channel; do not publish real user data in issues.

Production gate: cross-user adversarial DB/storage tests, secure ingestion, verified provider/webhook contracts, signed purchase verification, audit remediation, native device review and incident-response drill.

# Dependency security review — 2026-10-07

Scope: Renewly npm workspaces, production dependency graph. This is not a complete source security audit, license clearance or risk acceptance.

## Actual results

- `npm audit --omit=dev --json` initially reported 30 findings: 19 high, 11 moderate, no critical.
- `npx expo install --check` identified five SDK 57-compatible patch updates.
- Applied Expo 57.0.27, constants 57.0.21, linking 57.0.12, notifications 57.0.22 and router 57.0.25 through the existing npm workspace; lockfile updated.
- Repeat `npm audit --omit=dev`: **29 findings, 18 high and 11 moderate**. Parent-package findings propagate a smaller set of underlying advisories; this is not 29 distinct CVEs.
- `npx expo install --check`: dependencies up to date. `npm ls --depth=0` passed.
- Post-update mobile/domain tests, typecheck/lint, cleared web export, 13 local browser checks and full isolated backend/cloud suite passed. Native builds remain unrun.

## Remaining underlying advisories

| Package/path | Severity | Evidence / remaining action |
|---|---|---|
| braces 3.0.3 via micromatch/Metro | High | [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm). Registry latest was 3.0.3, still in affected range. Assess build-time untrusted glob exposure; do not expose dev tooling to untrusted networks. Upstream-compatible fix remains needed. |
| node-forge 1.4.0 via Expo signing tooling | High | [GHSA-86w9-cpqp-85rv](https://github.com/advisories/GHSA-86w9-cpqp-85rv). Registry latest was 1.4.0, still affected. Signing/verification impact needs review before release. |
| decode-uri-component 0.2.2 via query-string/router | Moderate | [GHSA-vcc3-ghjq-m6fr](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr). Registry latest is 0.5.0; npm suggests router 58.0.16, outside current SDK. No blind semver-breaking override applied; examine deep-link malformed-input reachability and compatible upstream fix. |
| uuid 7.0.3 via xcode/config plugins | Moderate | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq). Buffer-bound issue in v3/v5/v6; validate caller reachability, then use a compatible parent fix or explicitly tested replacement. |

Npm's force fix proposes Expo 44.0.6 / older React Native or SDK 58 router changes. Those are not safe patch remediation and were not applied. No security exceptions were accepted. Package-license policy/inventory, full dev-dependency audit, source reachability analysis and native compatibility remain separate gates.

## Reproduce

From the nested worktree Renewly app root:

```sh
npm audit --omit=dev
npm ls --depth=0
npm run typecheck
npm run lint
npm run test --workspace=@renewly/mobile
npm test
```

From `apps/mobile/`: `npx expo install --check`.

Official upgrade guidance: [Expo SDK upgrade walkthrough](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/). Preserve SDK compatibility and verify native builds before declaring a fix safe.

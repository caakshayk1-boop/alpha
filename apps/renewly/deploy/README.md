# Renewly live review

The review site combines the exported Next landing pages and the actual Expo notebook at `/app/`. It is a local-only review, not a production cloud or App Store launch. All files remain isolated under `apps/renewly` in the Alpha workspace.

## Reproduce

From `apps/renewly` (Node 22.13+):

```sh
npm ci
npm run check
deno test --allow-env supabase/tests
npm run build:review
../../node_modules/.bin/wrangler dev --config wrangler.jsonc --port 8803
```

The Wrangler executable in the parent workspace can also be invoked as `../../node_modules/.bin/wrangler` from this directory. Use that path for both local development and deployment:

```sh
../../node_modules/.bin/wrangler dev --config wrangler.jsonc --port 8803
npx playwright test --config deploy/playwright.config.ts
../../node_modules/.bin/wrangler deploy --config wrangler.jsonc
RENEWLY_REVIEW_URL=https://renewly.askakshay.com npx playwright test --config deploy/playwright.config.ts
```

`build:review` disables Expo dotenv loading and removes public Expo environment variables from the child build. The public artifact therefore cannot accidentally enable cloud accounts from a developer's environment. Never upload `.env`, source maps with private configuration, or service credentials. The worker serves static content only; it has no Supabase secrets or database bindings.

## Deployment behavior

- Custom domain: `renewly.askakshay.com`.
- `/` and country/privacy/terms/preview pages: Next static export.
- `/app/`: Expo Router single-page export; direct extensionless routes fall back to its HTML shell. Missing assets remain 404.
- No indexing, no request observability logs configured, no analytics scripts.
- CSP hashes inline scripts; framing and object embedding are denied. Cloud connections are disabled in the review policy.
- HTML revalidates; browser notebook data is not a server backup. Home-screen installation metadata does not imply offline page loading or scheduled reminders.
- `/healthz` returns the deployment mode only, with no private data.

## Recovery

Use Cloudflare Worker deployment history to roll back the `renewly` worker if live checks fail. Rollback does not change browser storage. Export a JSON backup before clearing local storage. This release does not run database migrations or alter any other application domain.

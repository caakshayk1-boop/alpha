# AKK personal project hub

Static, server-rendered portfolio at https://akk.askakshay.com/. The build is isolated from the main Ask Akshay site and the linked applications.

## Local checks

```sh
npm ci
npm run build
npm run check
npx astryx doctor --built dist
```

For browser checks, run `npx vite preview --host 127.0.0.1 --port 8813 --strictPort` in one terminal, then `npm run check:browser` in another. The suite uses installed Google Chrome through Playwright. It covers project saving, filtering, URL restoration, sorting, details, tool recommendations, reading filters, keyboard calendar inspection, themes, reduced motion, storage denial, server-rendered fallbacks, four viewport widths, and axe accessibility checks. Screenshots are saved under `/tmp/akk-review`.

Set `AKK_TEST_URL=https://akk.askakshay.com` to verify a deployed build instead. Tests use fresh browser contexts; they do not send subscription forms or write to linked apps.

## Activity snapshot

`npm run refresh:activity` retrieves public GitHub contribution totals, validates the snapshot, and replaces `src/activity.json` only on success. Build, check and deploy to publish it. The UI displays its capture date; activity is not a live feed.

## Release

From the repository root, `npm run akk:deploy` builds, checks, and publishes through `wrangler.akk.jsonc`. The GitHub workflow checks changes; deployment is manual. Only the AKK custom domain is attached to this worker.

See `docs/CONTENT-SOURCES.md` for verified sources and feature coverage. Revenue, personal health/travel history, and videos require supplied public sources. Existing tracker records remain in their respective apps.

/* Test-only module hooks: resolve the same aliases the app's Vite config uses, so plain node can run the real build-time modules. */
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
process.env.TRIPWIRE_APP ||= `${ROOT}apps/tripwire/`;
process.env.RULEBOOK_DATA_DIR ||= `${ROOT}apps/lockedfree/ledger`;
process.env.RULEBOOK_FEED_DIR ||= `${ROOT}apps/lockedfree/feed`;
register(new URL('./resolve.mjs', import.meta.url), { data: { root: pathToFileURL(ROOT).href } });

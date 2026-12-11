// Editions and their feed are members-only since 1 Dec 2026 (members.js). The public home page must not send readers or feed
// readers to a page that answers the members gate (11 Dec 2026 review: it said both were "already on the site and in the feed").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain JS module
import { isMembersPath } from '../members.js';

test('the public home page links to no members-only address except the labelled members sign-in', () => {
  const html = readFileSync(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => h.startsWith('/'));
  const gated = hrefs.filter((h) => isMembersPath(new URL(h, 'https://x').pathname));
  assert.deepEqual(gated, ['/terminal/'], 'only the members sign-in card may point into the members area');
  assert.doesNotMatch(html, /already on the site and in the/);
});

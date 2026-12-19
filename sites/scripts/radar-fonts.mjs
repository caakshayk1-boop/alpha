/* Radar's two display faces, Clash Display and Satoshi (Fontshare, free for commercial web use), for the sites that wear
   Radar's look (19 Dec 2026, owner: "same app feel as Radar"). They are not in the repository, so each build copies them
   from Radar's live site into the site's public/fonts/. A failed fetch never fails the build: the page then falls back
   to Satoshi's and Clash's listed fallbacks (Arial / system sans). Usage: node ../scripts/radar-fonts.mjs <site dir>. */
import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const site = process.argv[2];
if (!site) { console.error('usage: node radar-fonts.mjs <site dir>'); process.exit(2); }
const out = join(resolve(site), 'public', 'fonts');
mkdirSync(out, { recursive: true });
const FILES = ['clash.woff2', 'satoshi.woff2'];
for (const name of FILES) {
  const to = join(out, name);
  if (existsSync(to) && statSync(to).size > 1000) continue;
  try {
    const res = await fetch(`https://radar.askakshay.com/assets/${name}`, { signal: AbortSignal.timeout(20000) });
    const buf = Buffer.from(await res.arrayBuffer());
    // A real woff2 file starts with the bytes "wOF2"; anything else (an error page) is not written.
    if (!res.ok || buf.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error(`HTTP ${res.status}, not a woff2 file`);
    writeFileSync(to, buf);
    console.log(`radar-fonts: ${name} (${buf.length} bytes)`);
  } catch (e) {
    console.warn(`radar-fonts: could not fetch ${name} (${e.message}); the page uses the fallback font`);
  }
}

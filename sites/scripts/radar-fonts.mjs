/* Radar's two display faces, Clash Display and Satoshi (Fontshare, free for commercial web use), for the sites that wear
   Radar's look (19 Dec 2026, owner: "same app feel as Radar"). They are not in the repository, so each build copies them
   from a live site into the site's public/fonts/. A failed fetch never fails the build: the page then falls back
   to Satoshi's and Clash's listed fallbacks (Arial / system sans). Usage: node ../scripts/radar-fonts.mjs <site dir>.
   21 Dec 2026: two sources, not one. If Radar's site is down, the file comes from Fontshare's own CDN (the same URLs
   apps/radar/media.mjs used). 25 Dec 2026: Radar moved to Bricolage and Inter and no longer serves these two files, so the first source
   is now Alpha's live site, which does. The files stay out of this public repository: Fontshare's licence does not allow
   handing out the font files themselves. */
import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const site = process.argv[2];
if (!site) { console.error('usage: node radar-fonts.mjs <site dir>'); process.exit(2); }
const out = join(resolve(site), 'public', 'fonts');
mkdirSync(out, { recursive: true });
const FILES = {
  'clash.woff2': ['https://alpha.askakshay.com/fonts/clash.woff2', 'https://cdn.fontshare.com/wf/DK2FOA46SRWJ5HXWWU5TK4N4CMHYD236/FPEAXZZSH5L2K5MTJFRIWD2MC32IJMN3/THOOS4VOCKT7H2XEB27NQDYM2NYS4AAR.woff2'],
  'satoshi.woff2': ['https://alpha.askakshay.com/fonts/satoshi.woff2', 'https://cdn.fontshare.com/wf/NWBQYJIM7GCZ5XWD7D26ARB3VDY55ZRT/K63EV2KZIGKLE7RANQ2U42S6SVHU5RJ7/X6XYTKIVDUW7GZTZPZNN4EUM5KH54KHF.woff2'],
};
for (const [name, urls] of Object.entries(FILES)) {
  const to = join(out, name);
  if (existsSync(to) && statSync(to).size > 1000) continue;
  const tried = [];
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      const buf = Buffer.from(await res.arrayBuffer());
      // A real woff2 file starts with the bytes "wOF2"; anything else (an error page) is not written.
      if (!res.ok || buf.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error(`HTTP ${res.status}, not a woff2 file`);
      writeFileSync(to, buf);
      console.log(`radar-fonts: ${name} (${buf.length} bytes) from ${new URL(url).host}`);
      break;
    } catch (e) { tried.push(`${new URL(url).host}: ${e.message}`); }
  }
  if (tried.length === urls.length) console.warn(`radar-fonts: could not fetch ${name} (${tried.join('; ')}); the page uses the fallback font`);
}

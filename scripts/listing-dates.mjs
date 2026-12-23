/* Writes worker/listing-dates.mjs from NSE's own list of shares:
     curl -A Mozilla/5.0 -o EQUITY_L.csv https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv
     node scripts/listing-dates.mjs EQUITY_L.csv
   Run it again now and then for new listings; a share that is not in the file simply shows no listing date. */
import { readFileSync, writeFileSync } from 'node:fs';
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const lines = readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/), head = lines[0].split(',').map((x) => x.trim()), si = head.indexOf('SYMBOL'), di = head.indexOf('DATE OF LISTING');
if (si < 0 || di < 0) throw new Error('not NSE\'s EQUITY_L.csv');
const rows = lines.slice(1).map((l) => {
  const c = l.split(','), s = c[si].trim(), m = /^(\d{2})-([A-Z]{3})-(\d{4})$/.exec(c[di].trim().toUpperCase()), day = m ? Date.UTC(Number(m[3]), MON.indexOf(m[2]), Number(m[1])) / 864e5 : NaN;
  if (!/^[A-Z0-9&-]{1,20}$/.test(s) || !(day > 0)) throw new Error('cannot read: ' + l); return [s, day];
}).sort((a, b) => (a[0] < b[0] ? -1 : 1));
if (rows.length < 2000) throw new Error(`only ${rows.length} shares`);
writeFileSync(new URL('../worker/listing-dates.mjs', import.meta.url), `// Built by scripts/listing-dates.mjs from NSE's EQUITY_L.csv. Do not edit. ${rows.length} shares: symbol, then the day it was listed (days since 1970, base 36).\nconst PACKED = '${rows.map(([s, d]) => `${s}:${d.toString(36)}`).join(' ')}';\nlet days = null;\n/** The day NSE listed this share, as days since 1970, or null when NSE's list does not hold it. */\nexport const listedDay = (sym) => { days ??= new Map(PACKED.split(' ').map((x) => { const i = x.indexOf(':'); return [x.slice(0, i), parseInt(x.slice(i + 1), 36)]; })); return days.get(sym) ?? null; };\n`);
console.log(rows.length, 'shares');

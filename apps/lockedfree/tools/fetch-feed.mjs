// Downloads the owner's daily feed into feed/ (gitignored) and refuses a bad one. Runs before every build.
// Source: trading-dashboard/docs/{screen,screen-detail,swot,seasonality}.json. The files contain bare NaN, which is not JSON; it becomes absence (a missing value), never zero.
import { writeFileSync, mkdirSync } from 'node:fs'; import { join } from 'node:path';
// 19 Nov 2026: the feed is read from the hub (alpha.askakshay.com/data/<name>.json), which passes the owner's files through byte for byte (checked for all eight names below), and falls back to the source repository if the hub does not answer. FEED_BASE overrides both.
const BASES = process.env.FEED_BASE ? [process.env.FEED_BASE] : ['https://alpha.askakshay.com/data', 'https://raw.githubusercontent.com/caakshayk1-boop/trading-dashboard/main/docs']; const dir = join(process.cwd(), 'feed'); mkdirSync(dir, { recursive: true });
const get = async (f) => { let last; for (let i = 0; i < 3; i++) { for (const B of BASES) { try { const r = await fetch(`${B}/${f}.json`, { signal: AbortSignal.timeout(90000) }); if (!r.ok) throw new Error(r.status); return JSON.parse((await r.text()).replace(/\bNaN\b/g, 'null').replace(/-?\bInfinity\b/g, 'null')); } catch (e) { last = e; } } if (i === 2) throw new Error(`${f}: ${last.message}`); await new Promise((x) => setTimeout(x, 2000 * (i + 1))); } };
const [screen, detail, swot, seasonality] = await Promise.all(['screen', 'screen-detail', 'swot', 'seasonality'].map(get));
const bad = []; const rows = screen.rows || [];
if (rows.length < 900) bad.push(`only ${rows.length} rows`); if (new Set(rows.map((r) => r.sym)).size !== rows.length) bad.push('duplicate symbols'); if (!screen.price_date) bad.push('no price_date');
const age = (Date.now() - Date.parse(screen.price_date)) / 864e5; if (age > 6) bad.push(`price_date ${screen.price_date} is ${age.toFixed(1)} days old`);
// Statement vintage (audit F2, 5 Dec 2026): the screens judge ANNUAL statements, and the gates above cannot see them go stale —
// prices stay fresh while the accounts underneath age a full year. Each detail record's newest statement year-end is years[0].end;
// if the MEDIAN stock's newest statement ended more than ~18 months before the price date, the feed is refused, in the same way a
// stale price date is. (18 months, not 12: a healthy feed in the weeks before results season legitimately shows year-ends ~14
// months back; a feed that has slipped a full year shows ~20+.)
const stmtEnds = Object.values(detail.detail || {}).map((d) => (Array.isArray(d?.years) && d.years.length ? d.years[0].end : null)).filter((x) => typeof x === 'string').sort();
let stmtMedian = null;
if (stmtEnds.length < 900) bad.push(`statement year-ends for only ${stmtEnds.length} stocks`);
else { stmtMedian = stmtEnds[Math.floor(stmtEnds.length / 2)]; const stmtAge = (Date.parse(screen.price_date) - Date.parse(stmtMedian)) / 864e5; if (!(stmtAge <= 548)) bad.push(`statements stale: the median newest statement year-end ${stmtMedian} is ${Math.round(stmtAge)} days before price_date ${screen.price_date}`); }
if (screen.is_fallback) bad.push('source says is_fallback'); if (Object.keys(detail.detail || {}).length < 900) bad.push('detail incomplete'); if (Object.keys(swot.swot || {}).length < 900) bad.push('swot incomplete');
if (bad.length) { console.error('FEED REJECTED: ' + bad.join('; ')); process.exit(1); }
// compact the row set: drop trade-ladder and verdict fields we deliberately do not publish (ADR-010)
for (const r of rows) { delete r.lad; delete r.vd; }
writeFileSync(join(dir, 'screen.json'), JSON.stringify(screen)); writeFileSync(join(dir, 'detail.json'), JSON.stringify(detail)); writeFileSync(join(dir, 'swot.json'), JSON.stringify(swot)); writeFileSync(join(dir, 'seasonality.json'), JSON.stringify(seasonality));
// optional context files (ADR-022): market regime, barometer, today's pulse and the dataset health table. Best effort: if one cannot be fetched or does not look right, it is simply not written, and its widget says it is unavailable. They never block a build.
for (const f of ['pulse', 'regime', 'barometer', 'data-health']) { try { const j = await get(f); const ok = f === 'pulse' ? Array.isArray(j.sectors) && j.sectors.length && j.breadth : f === 'regime' ? j.today?.regime && j.today?.date : f === 'barometer' ? typeof j.today?.score === 'number' && Array.isArray(j.today?.parts) : Array.isArray(j.datasets); if (ok) writeFileSync(join(dir, f + '.json'), JSON.stringify(j)); else console.warn(`optional ${f}.json has an unexpected shape; skipped`); } catch (e) { console.warn(`optional ${f}.json unavailable: ${e.message || e}`); } }
console.log(`feed ok: ${rows.length} stocks, price_date ${screen.price_date}, built ${screen.built_on}, statements: median newest year-end ${stmtMedian}`);

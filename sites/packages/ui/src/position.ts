/* The position summary (23 Dec 2026): under every share chart, what the two paper books did with that share: what triggered it,
 * where it was bought, where it was or will be sold, and the result. Tripwire and Rulebook each publish /data/positions.json from
 * their own ledger modules; nothing here computes a level, a date or a result. A field the book did not record is left out, never
 * filled in. The same strings are drawn by the four apps (Radar carries a built copy). */
import type { Level, Marker } from './power-chart.ts';

export type BookName = 'Tripwire' | 'Rulebook';
export interface PaperPosition {
  id: string; book: BookName; /** The rule or screen, in words. */ rule: string;
  state: 'open' | 'waiting' | 'closed' | 'missed';
  /** The close the rule fired on, and the price there. */ signal: string; signalPx?: number | null;
  entry?: { day: string; px: number } | null; exit?: { day: string; px: number | null; why: string } | null;
  /** The stop in force now (after a first target it is the entry price). */ stop?: number | null; stopNote?: string | null;
  targets?: { px: number; hit?: string | null }[];
  /** The last day it may be held, when the calendar can name it. */ lastDay?: string | null; left?: number | null; of?: number | null;
  /** The last price the ledger recorded. */ mark?: { px: number; day: string } | null;
  /** Shares bought, the rupees put in, and the shares still held after a part was sold. */ qty?: number | null; put?: number | null; held?: number | null;
  /** A closed position's result after costs, as the book publishes it. */ result?: { pct: number | null; r?: number | null; money?: number | null } | null;
  /** What the rule read when it fired. */ why: [name: string, reading: string][];
  /** Why a pick was not entered. */ note?: string | null;
  /** A waiting position: the session whose open it is bought at, and the book's skip rule there, in words. */ enterOn?: string | null; entryRule?: string | null;
  /** The book's own page for it: a path on the book's site, or a full address from another app. */ href: string;
}
export interface PositionView { /** The clock to read a waiting entry against (ms); the reader's own clock when left out. */ now?: number; live?: { px: number; t: number } | null; /** Show this one first. */ focus?: string | null; /** Leave the link to the book out (the page has its own). */ noLink?: boolean; heading?: string }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const dayWords = (d: string) => { const [y, m, x] = d.split('-').map(Number); return `${x} ${MON[m - 1]} ${y}`; };
const rs = (v: number) => '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = (v: number) => '₹' + Math.round(v).toLocaleString('en-IN');
const signed = (v: number, dp: number, tail: string) => { const x = Math.abs(v).toFixed(dp); return `${Number(x) === 0 ? '' : v > 0 ? '+' : '−'}${x}${tail}`; };
const tone = (v: number | null | undefined) => (fin(v) ? (v > 0 ? 'up' : v < 0 ? 'down' : '') : '');
const HREF = /^(\/(?!\/)|https:\/\/(tripwire|lockedfree)\.askakshay\.com\/)/;

const RANK = { open: 0, waiting: 1, closed: 2, missed: 3 } as const;
const last = (p: PaperPosition) => p.exit?.day ?? p.entry?.day ?? p.signal;
/** Open first, then waiting, closed and not entered; the newest first inside each. */
export const orderPositions = (list: readonly PaperPosition[], focus?: string | null) => [...list].sort((a, b) => Number(b.id === focus) - Number(a.id === focus) || RANK[a.state] - RANK[b.state] || last(b).localeCompare(last(a)) || a.id.localeCompare(b.id));

/** Keep only well-formed rows: this arrives over the network in Alpha and Radar. */
export function readPositions(j: unknown): PaperPosition[] | null {
  const rows = (j as { positions?: unknown })?.positions; if (!Array.isArray(rows)) return null;
  return rows.filter((p): p is PaperPosition => !!p && typeof p.id === 'string' && (p.book === 'Tripwire' || p.book === 'Rulebook') && typeof p.rule === 'string' && Object.hasOwn(RANK, p.state) && ISO.test(p.signal) && Array.isArray(p.why)
    && typeof p.href === 'string' && (p.state !== 'open' && p.state !== 'closed' || ISO.test(p.entry?.day) && fin(p.entry?.px)) && (p.state !== 'closed' || ISO.test(p.exit?.day)));
}
/** What this site's Worker answers for one share: the rows, and the books that could not be read. */
export async function fetchPositions(sym: string, signal?: AbortSignal): Promise<{ list: PaperPosition[]; missing: string[] }> {
  const r = await fetch(`/api/position?s=${encodeURIComponent(sym)}`, { signal }); if (!r.ok) throw new Error('positions'); const j = await r.json() as { missing?: unknown };
  const list = readPositions(j); if (!list) throw new Error('positions');
  return { list, missing: Array.isArray(j.missing) ? j.missing.filter((x): x is string => typeof x === 'string') : [] };
}

/** The chart's own layers for these positions: every fill as a marker; the lines of the one shown first. */
export function positionLayers(list: readonly PaperPosition[], focus?: string | null): { levels: Level[]; markers: Marker[]; levelsLabel: string } {
  const seen = new Set<string>(), markers: Marker[] = [], both = new Set(list.map((p) => p.book)).size > 1;
  const add = (date: string, label: string, t: Marker['tone']) => { const k = `${date}|${label}`; if (!seen.has(k)) { seen.add(k); markers.push({ date, label, tone: t }); } };
  for (const p of list) {
    const who = both ? `${p.book}, ${p.rule}` : p.rule;
    if (p.entry) add(p.entry.day, `Bought ${rs(p.entry.px)} · ${who}`, 'entry');
    p.targets?.forEach((t, i) => { if (t.hit) add(t.hit, `Target${p.targets!.length > 1 ? ` ${i + 1}` : ''} reached · ${who}`, 'info'); });
    if (p.exit) add(p.exit.day, `Sold${fin(p.exit.px) ? ` ${rs(p.exit.px)}` : ''} · ${p.exit.why} · ${who}`, 'exit');
  }
  const p = orderPositions(list, focus)[0], levels: Level[] = [];
  if (p?.entry && (p.state === 'open' || p.state === 'closed')) {
    levels.push({ value: p.entry.px, label: 'Entry', tone: 'entry' });
    if (p.state === 'open') { if (fin(p.stop) && p.stop !== p.entry.px) levels.push({ value: p.stop, label: 'Stop', tone: 'stop' }); p.targets?.forEach((t, i) => { if (!t.hit) levels.push({ value: t.px, label: p.targets!.length > 1 ? `Target ${i + 1}` : 'Target', tone: 'target' }); }); }
    else if (fin(p.exit?.px)) levels.push({ value: p.exit!.px as number, label: 'Exit', tone: 'ref' });
  }
  // Named after the lines that are really there: a closed trade has no stop or target left.
  const aims = levels.filter((l) => l.tone === 'target').length, parts = [...levels.filter((l) => l.tone !== 'target').map((l, i) => (i ? l.label.toLowerCase() : l.label)), ...(aims ? [aims > 1 ? 'targets' : 'target'] : [])];
  const levelsLabel = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? 'Entry, stop and targets';
  return { levels, levelsLabel, markers: markers.sort((a, b) => a.date.localeCompare(b.date)) };
}

/** The live price, only when it is later than the ledger's mark and close enough to it to be the same share count (a split halves it). */
function priceNow(p: PaperPosition, live?: PositionView['live']) {
  const m = p.mark ?? null;
  if (live && fin(live.px) && live.px > 0 && fin(live.t)) { const day = new Date((live.t + 19800) * 1000).toISOString().slice(0, 10), ref = m?.px ?? p.entry?.px; if (ref && Math.abs(live.px / ref - 1) <= 0.25 && day >= (m?.day ?? p.entry?.day ?? '')) return { px: live.px, live: true, day }; }
  return m ? { px: m.px, live: false, day: m.day } : null;
}
const STATE = { open: 'Open', waiting: 'Waiting to enter', closed: 'Closed', missed: 'Not entered' } as const;
/** NSE opens at 09:15 IST (03:45 UTC). After that, a waiting entry's open has happened and only the book's record of it is still to come
 *  (28 Dec 2026, owner: a pick read "waiting to enter" and "not bought yet" at 14:10 on the day it was bought). */
export const entryOpenPassed = (p: PaperPosition, now = Date.now()) => p.state === 'waiting' && !!p.enterOn && ISO.test(p.enterOn) && now >= Date.parse(p.enterOn + 'T03:45:00Z');
/** Lower the first letter to continue a sentence, but leave an abbreviation or a name alone. */
const mid = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const stopWord = (s: string) => s.trim().replace(/\.$/, '');

/** One plain sentence or three: what happened, in order. */
export function positionStory(p: PaperPosition, now = Date.now()): string {
  const name = `${p.rule} ${p.book === 'Rulebook' ? 'screen' : 'rule'}`, picked = `The ${name} picked this share at the ${dayWords(p.signal)} close`, half = p.targets?.[0];
  if (p.state === 'missed') return `This share met the ${name} at the ${dayWords(p.signal)} close, but the paper book did not buy it${p.note ? `: ${mid(stopWord(p.note))}` : ''}.`;
  if (p.state === 'waiting' && p.enterOn && entryOpenPassed(p, now)) return `${picked}. The paper book's entry was decided at the ${dayWords(p.enterOn)} open${p.entryRule ? ` (${stopWord(p.entryRule)})` : ''}; the price it paid is recorded after that day's close.`;
  if (p.state === 'waiting' || !p.entry) return `${picked}. The paper book buys at the ${p.enterOn ? `${dayWords(p.enterOn)}` : "next session's"} open${p.entryRule ? ` (${stopWord(p.entryRule)})` : ''}.`;
  const bought = p.entry.day === p.signal ? `The ${name} picked this share on ${dayWords(p.signal)} and the paper book bought it that day at ${rs(p.entry.px)}.` : `${picked}. The paper book bought it on ${dayWords(p.entry.day)} at ${rs(p.entry.px)}.`;
  if (p.state === 'closed' && p.exit) return `${bought} ${half?.hit ? `Half was sold at the first target on ${dayWords(half.hit)} at ${rs(half.px)}, and the rest` : 'It'} was sold on ${dayWords(p.exit.day)}${fin(p.exit.px) ? ` at ${rs(p.exit.px)}` : ''}: ${mid(stopWord(p.exit.why))}.`;
  return bought + (p.stopNote ? ` ${stopWord(p.stopNote)}.` : '');
}

const cell = (k: string, v: string, sub: string, cls = '') => `<div class="pp-step ${cls}"><dt>${esc(k)}</dt><dd><b>${esc(v)}</b><span>${esc(sub)}</span></dd></div>`;
function ladder(p: PaperPosition, now: ReturnType<typeof priceNow>): string {
  const top = p.targets?.at(-1)?.px; if (p.state !== 'open' || !p.entry || !now || !fin(p.stop) || !fin(top) || !(top > p.stop)) return '';
  const lo = Math.min(p.stop, p.entry.px), at = (v: number) => Math.min(100, Math.max(0, ((v - lo) / (top - lo)) * 100)), e = at(p.entry.px), n = at(now.px);
  const pc = (v: number) => `${v.toFixed(1)}%`, side = now.px >= p.entry.px ? 'up' : 'down';   // drawn with attributes: the sites' security policy forbids inline styles
  return `<svg class="pp-lad" width="100%" height="16" aria-hidden="true"><rect class="pp-track" y="5" width="100%" height="6" rx="3"/><rect class="pp-fill ${side}" data-pp x="${pc(Math.min(e, n))}" y="5" width="${pc(Math.abs(n - e))}" height="6"/>${p.targets!.slice(0, -1).map((t) => `<rect class="pp-tick" x="${pc(at(t.px))}" y="5" width="2" height="6"/>`).join('')}<rect class="pp-in" x="${pc(e)}" y="1" width="2" height="14"/><circle class="pp-dot ${side}" data-pp cx="${pc(n)}" cy="8" r="6"/></svg>`;
}
function plan(p: PaperPosition, now: ReturnType<typeof priceNow>): string {
  if (p.state !== 'open') return '';
  const out: string[] = [];
  if (fin(p.stop)) out.push(`<li><span>Stop</span><b>${rs(p.stop)}</b></li>`);
  p.targets?.forEach((t, i) => out.push(`<li><span>${p.targets!.length > 1 ? `Target ${i + 1}` : 'Target'}</span><b>${rs(t.px)}</b>${t.hit ? `<small>reached ${dayWords(t.hit)}</small>` : ''}</li>`));
  if (p.lastDay || fin(p.left)) out.push(`<li><span>Time limit</span><b>${p.lastDay ? dayWords(p.lastDay) : `${p.left} sessions left`}</b>${p.lastDay && fin(p.left) ? `<small>${p.left} sessions left</small>` : ''}</li>`);
  return out.length ? `<div class="pp-plan"><h4>It sells at whichever comes first</h4>${ladder(p, now)}<ul>${out.join('')}</ul></div>` : '';
}
function card(p: PaperPosition, v: PositionView): string {
  const passed = entryOpenPassed(p, v.now ?? Date.now());
  const now = p.state === 'open' ? priceNow(p, v.live) : null, move = now && p.entry ? (now.px / p.entry.px - 1) * 100 : null, r = p.result;
  const big = p.state === 'closed' ? (fin(r?.pct) ? [signed(r!.pct as number, 2, '%'), tone(r!.pct), ['after costs', fin(r!.r) ? signed(r!.r as number, 2, ' R') : '', fin(r!.money) ? signed(r!.money as number, 0, '').replace(/^([+−]?)(\d+)$/, (_, s: string, n: string) => s + '₹' + Number(n).toLocaleString('en-IN')) : ''].filter(Boolean).join(' · ')] : null)
    : fin(move) ? [signed(move, 2, '%'), tone(move), `since entry · ${rs(now!.px)}${now!.live ? ' now' : ` at the ${dayWords(now!.day)} close`}`] : null;
  const exit = p.state === 'closed' && p.exit ? cell('Exit', fin(p.exit.px) ? rs(p.exit.px) : 'Price not recorded', `${dayWords(p.exit.day)} · ${p.exit.why}`) : cell('Exit', p.state === 'missed' ? 'None' : 'Not yet', p.state === 'open' ? (p.lastDay ? `by ${dayWords(p.lastDay)} at the latest` : 'stop, target or time limit') : p.state === 'waiting' ? (passed ? 'set once the fill is recorded' : 'set once it is bought') : 'never bought', 'off');
  const steps = cell('Trigger', dayWords(p.signal), fin(p.signalPx) ? `close ${rs(p.signalPx)}` : p.book === 'Rulebook' ? 'weekly screen run' : 'at the close') + (p.entry ? cell('Entry', rs(p.entry.px), dayWords(p.entry.day)) : cell('Entry', p.state === 'missed' ? 'None' : p.enterOn ? `${dayWords(p.enterOn).replace(/ \d{4}$/, '')} open` : 'Next open', p.state === 'missed' ? 'not bought' : passed ? 'price recorded after the close' : 'not bought yet', 'off')) + exit;
  const held = [fin(p.qty) ? `${p.qty.toLocaleString('en-IN')} paper shares bought` : '', fin(p.held) ? `${p.held.toLocaleString('en-IN')} still held` : '', fin(p.put) ? `${whole(p.put)} put in` : ''].filter(Boolean).join(' · ');
  return `<article class="pp-card" data-state="${p.state}"><div class="pp-top"><p><span class="pp-state">${passed ? 'Entry being recorded' : STATE[p.state]}</span><span class="pp-rule">${esc(p.book)} · ${esc(p.rule)}</span></p>${big ? `<p class="pp-res"><b class="${big[1]}" data-pp>${esc(big[0])}</b><span data-pp>${esc(big[2])}</span></p>` : ''}</div>`
    + `<p class="pp-say">${esc(positionStory(p, v.now ?? Date.now()))}</p><dl class="pp-steps">${steps}</dl>${plan(p, now)}`
    + (p.why.length ? `<div class="pp-why"><h4>What triggered it</h4><ul>${p.why.map(([k, t]) => `<li><b>${esc(k)}</b> ${esc(/[.!?]$/.test(t) ? t : `${t}.`)}</li>`).join('')}</ul></div>` : '')
    + (held ? `<p class="pp-held">${esc(held)}</p>` : '')
    + (!v.noLink && HREF.test(p.href) ? `<a class="pp-link" href="${esc(p.href)}"${p.href[0] === '/' ? '' : ' target="_blank" rel="noopener"'}>Open the full record${p.href[0] === '/' ? '' : ` on ${p.book}`}</a>` : '') + '</article>';
}
const rowOf = (p: PaperPosition, link: boolean) => { const r = p.result?.pct, a = p.entry ? `${dayWords(p.entry.day)} at ${rs(p.entry.px)}` : dayWords(p.signal), b = p.exit ? ` → ${dayWords(p.exit.day)}${fin(p.exit.px) ? ` at ${rs(p.exit.px)}` : ''}` : ''; const tag = link && HREF.test(p.href) ? [`<a href="${esc(p.href)}"${p.href[0] === '/' ? '' : ' target="_blank" rel="noopener"'}>`, '</a>'] : ['<span>', '</span>']; return `<li>${tag[0]}<b>${esc(p.book)} · ${esc(p.rule)}</b><small>${esc(a + b)}${p.exit ? ` · ${esc(p.exit.why)}` : p.note ? ` · ${esc(stopWord(p.note))}` : ''}</small>${tag[1]}<em class="${tone(r)}">${fin(r) ? signed(r, 2, '%') : STATE[p.state]}</em></li>`; };

/** The whole block. Every open or waiting position gets a card; with none, the latest closed one does; the rest are rows. An empty
 *  list is one quiet line, so a reader who opens any chart knows the books were checked. */
export function positionHtml(list: readonly PaperPosition[], v: PositionView = {}, missing: readonly string[] = [], books: readonly string[] = ['Tripwire', 'Rulebook']): string {
  const all = orderPositions(list, v.focus), current = all.filter((p) => p.state === 'open' || p.state === 'waiting' || p.id === v.focus), cards = current.length ? current : all.slice(0, 1), rest = all.filter((p) => !cards.includes(p));
  const lost = missing.length ? `<p class="pp-none">${esc(missing.join(' and '))} did not answer, so ${missing.length > 1 ? 'their' : 'its'} positions are not shown.</p>` : '', read = books.filter((b) => !missing.includes(b));
  const none = !all.length && read.length ? `<p class="pp-none">No paper position in this share, now or before, in ${esc(read.join(' or '))}.</p>` : '';
  return `<h3 class="pp-h">${esc(v.heading ?? 'Paper position')}</h3>${cards.map((p) => card(p, v)).join('')}${none}${lost}`
    + (rest.length ? `<details class="pp-more"><summary>${rest.length} other ${rest.length === 1 ? 'entry' : 'entries'} in this share</summary><ul>${rest.map((p) => rowOf(p, !v.noLink)).join('')}</ul></details>` : '')
    + (all.length ? `<p class="pp-foot">${all.some((p) => p.entry) ? `On the chart: B bought, S sold${all.some((p) => p.targets?.some((t) => t.hit)) ? ', T target reached' : ''}. ` : ''}Paper records only, not advice.</p>` : '');
}
/** New prices into a standing block: only the figures that move, so an open list or the reader's focus is never disturbed. */
export function paintPosition(host: Element, html: string): void {
  const next = document.createElement('template'); next.innerHTML = html; const a = host.querySelectorAll('[data-pp]'), b = next.content.querySelectorAll('[data-pp]');
  if (a.length !== b.length) { host.innerHTML = html; return; }
  b.forEach((n, i) => { const o = a[i]; for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value); if (!n.children.length && o.textContent !== n.textContent) o.textContent = n.textContent; });
}

const SITE = { Tripwire: 'https://tripwire.askakshay.com', Rulebook: 'https://lockedfree.askakshay.com' } as const;
/** The open-trade strip (31 Dec 2026, owner: "whenever I open any charts, if they are part of LockedFree and Tripwire, it should show
 *  across all the 4 apps that they are part of the current engine's open trade"): one line per open or waiting position in either
 *  book, at the top of the chart, before the reader looks at the price. Built from the same rows as the summary under the chart;
 *  nothing is computed beyond the move since entry. Empty when neither book holds or is about to buy the share. */
export function openTradesHtml(list: readonly PaperPosition[], v: Pick<PositionView, 'live' | 'now' | 'focus'> = {}): string {
  const current = orderPositions(list, v.focus).filter((p) => p.state === 'open' || p.state === 'waiting');
  if (!current.length) return '';
  const row = (p: PaperPosition) => {
    const label = p.book === 'Rulebook' ? 'screen' : 'rule', now = p.state === 'open' ? priceNow(p, v.live) : null, move = now && p.entry ? (now.px / p.entry.px - 1) * 100 : null;
    const head = p.state === 'open' ? `Open trade in ${p.book}` : entryOpenPassed(p, v.now ?? Date.now()) ? `Bought today by ${p.book}` : `${p.book} buys next`;
    const bits = p.state === 'open' && p.entry
      ? [`bought ${dayWords(p.entry.day).replace(/ \d{4}$/, '')} at ${rs(p.entry.px)}`, fin(p.stop) ? `stop ${rs(p.stop)}` : '', p.targets?.find((t) => !t.hit) ? `target ${rs(p.targets.find((t) => !t.hit)!.px)}` : '']
      : [p.enterOn ? `at the ${dayWords(p.enterOn).replace(/ \d{4}$/, '')} open` : "at the next session's open", `picked at the ${dayWords(p.signal).replace(/ \d{4}$/, '')} close`];
    const pct = fin(move) ? `<b class="pp-ot-move ${tone(move)}" data-pp>${esc(signed(move, 1, '%'))}</b>` : '';
    return `<li data-book="${p.book}" data-state="${p.state}"><i class="pp-ot-dot" aria-hidden="true"></i><span class="pp-ot-text"><b>${esc(head)}</b> · ${esc(p.rule)} ${label}<small>${esc(bits.filter(Boolean).join(' · '))}</small></span>${pct}</li>`;
  };
  return `<ul class="pp-ot" aria-label="Open paper trades in this share">${current.map(row).join('')}</ul>`;
}
export const bookSite = (b: BookName) => SITE[b];

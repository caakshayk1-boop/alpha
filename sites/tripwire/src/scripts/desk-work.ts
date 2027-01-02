// My Desk's working parts (2 Jan 2027): the lists that do something and the one sheet that adds to them. desk.ts owns the saved copy
// (backup, restore, the summary) and calls drawWork after every change. Saved text is written with textContent, never as HTML.
import { addEntry, archivePaper, current, editEntry, recordPaperView, removePaper, reviewDue, setArchived, takePaper, uid, istDay, type State } from '@tw/store.ts';
import type { Paper, View } from '@tw/tracker.ts';
import { nseClockOpen } from '@tw/stamp.ts';
import { FOLLOW_CHANGED } from '../lib/desk-follow.ts';
import { checkRules, deskScore, HORIZON, paperSize, paperView, rehearse, SYMBOL, TARGETS, toBars, updateDesk } from '../lib/desk-work.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const el = (tag: string, text?: string | null, cls?: string) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const rs = (n: number, d = 2) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: d })}`;
const rr = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(2)}R`;
const tone = (n: number | null | undefined) => (n == null || n === 0 ? 'flat' : n > 0 ? 'up' : 'down');
const day = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayT = (t: number) => day(new Date((t + 19800) * 1000).toISOString());
const say = (t: string) => { const m = document.querySelector<HTMLElement>('[data-follow-message]'); if (m) m.textContent = t; };
const changed = () => document.dispatchEvent(new CustomEvent(FOLLOW_CHANGED));
const button = (text: string, act: () => void, cls = 'desk-mini') => { const b = el('button', text, cls) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', act); return b; };
/** A removal asks once more, in place, and forgets the question if it is not answered. */
const twice = (text: string, act: () => void) => { const b = button(text, () => { if (b.dataset.sure) { act(); return; } b.dataset.sure = '1'; b.textContent = 'Tap again to remove'; setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 3500); }); return b; };

type ScreenRow = { sym: string; name: string; price: number; r1d?: number; rsi?: number; atr_pct?: number; last_date?: string; stale?: boolean };
let screen: Promise<ScreenRow[]> | null = null;
const rowsOf = (): Promise<ScreenRow[]> => (screen ??= fetch('/data/screen.json').then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => j.rows ?? []).catch(() => { screen = null; return []; }));
let book: Promise<Record<string, any[]>> | null = null;
const bookOf = () => (book ??= fetch('/data/positions.json').then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => j.bySym ?? {}).catch(() => { book = null; return {}; }));
const barsAt = new Map<string, { at: number; x: any }>();
async function barsOf(syms: string[]) {
  const age = nseClockOpen(Date.now()) ? 55e3 : 9e5, want = [...new Set(syms)].filter((s) => SYMBOL.test(s) && Date.now() - (barsAt.get(s)?.at ?? 0) > age);
  for (let i = 0; i < want.length; i += 20) {
    try { const r = await fetch(`/api/bars?s=${encodeURIComponent(want.slice(i, i + 20).join(','))}`, { signal: AbortSignal.timeout(20000) }); const j = r.ok ? await r.json() : null; for (const [s, x] of Object.entries(j?.bars ?? {})) barsAt.set(s, { at: Date.now(), x }); } catch { /* the last saved state stands */ }
  }
  return (s: string) => barsAt.get(s)?.x ?? null;
}

const put = (id: string, nodes: Node[], empty: string) => {
  const box = $(`#${id}`); if (!box) return;
  if (!nodes.length) { box.replaceChildren(el('p', empty, 'pad empty')); return; }
  const ul = el('ul', null, 'rows'); ul.setAttribute('role', 'list'); ul.append(...nodes); box.replaceChildren(ul);
};
const line = (a: string, b: string, href?: string) => { const s = el('span', null, 'dr-id'), n = el('b'); if (href) { const l = el('a', a) as HTMLAnchorElement; l.href = href; n.append(l); } else n.textContent = a; s.append(n, el('small', b)); return s; };

function drawFollow(s: State, rows: ScreenRow[], bySym: Record<string, any[]>) {
  put('desk-follow', s.follows.map((sym) => {
    const row = rows.find((r) => r.sym === sym), pos = bySym[sym]?.find((p) => p.state === 'open') ?? bySym[sym]?.[0];
    const li = el('li', null, 'desk-follow-row');
    const state = !pos ? 'Not in the public book' : pos.state === 'open' ? `In the book: ${pos.rule}${pos.result?.r != null ? `, ${rr(pos.result.r)}` : ''}` : pos.state === 'closed' ? `Left the book ${pos.exit?.day ? day(pos.exit.day) : ''}${pos.result?.r != null ? `, ${rr(pos.result.r)}` : ''}` : `In the book: ${pos.rule}, waiting to enter`;
    const star = el('button', null, 'follow-toggle dr-star') as HTMLButtonElement; star.type = 'button'; star.dataset.deskFollow = sym; star.setAttribute('aria-label', `Follow ${sym}`); star.setAttribute('aria-pressed', 'true');
    const icon = el('span', '★'); icon.dataset.followIcon = ''; icon.setAttribute('aria-hidden', 'true'); star.append(icon);
    const px = el('span', null, 'dr-px');
    if (row) { px.append(el('b', rs(row.price))); if (row.r1d != null) { const m = el('small', `${row.r1d > 0 ? '+' : row.r1d < 0 ? '−' : ''}${Math.abs(row.r1d).toFixed(2)}%`); m.dataset.tone = tone(row.r1d); px.append(m); } } else px.append(el('small', 'No close'));
    const go = button('Practise', () => openSheet('paper', { sym })); go.setAttribute('aria-label', `Practise a trade in ${sym}`);
    li.append(star, line(sym, state, pos?.href), px, go); return li;
  }), 'You follow no names on this device.');
  const d = $('#desk-follow-day'), at = rows.find((r) => s.follows.includes(r.sym))?.last_date; if (d) d.textContent = at ? `Close of ${day(at)}` : '';
}
const KIND: Record<string, string> = { 'price-above': 'closes above ₹', 'price-below': 'closes below ₹', 'rsi-above': 'RSI above ', 'rsi-below': 'RSI below ' };
function drawWatch(s: State) {
  put('desk-watch', [...(s.watchRules ?? [])].sort((a, b) => Number(!!b.tripped) - Number(!!a.tripped)).map((w) => {
    const li = el('li'); if (w.tripped) li.dataset.hit = '';
    li.append(line(w.sym, `${KIND[w.kind] ?? w.kind}${w.level}${w.tripped ? `: tripped on ${w.tripped}` : w.day ? `: ${(w.kind.endsWith('above') ? w.value! >= w.level : w.value! <= w.level) ? 'already past it, so it trips on the next cross' : 'not yet'}, ${w.kind.startsWith('rsi') ? 'RSI ' : '₹'}${w.value} on the close of ${w.day}` : ': not checked'}`),
      twice('Remove', () => write('watchRules', (x) => ({ ...x, watchRules: (x.watchRules ?? []).filter((r) => r.id !== w.id) }), `Stopped watching ${w.sym}.`))); return li;
  }), 'Nothing watched yet. Pick a level and the next closes are checked against it.');
}
function drawNotes(s: State) {
  put('desk-journal', s.entries.filter((e) => !e.archived).map((e) => {
    const v = current(e), due = reviewDue(e), li = el('li', null, 'dr-note'); if (due === 'overdue' || due === 'today') li.dataset.hit = '';
    const when = v.reviewOn ? (due === 'overdue' ? `Look again was due ${day(v.reviewOn)}` : due === 'today' ? 'Look again today' : `Look again ${day(v.reviewOn)}`) : `Written ${day(e.created)}`;
    const body = el('span', null, 'dr-id'); body.append(el('b', e.sym), el('small', when), el('p', v.thesis)); if (v.invalidation) body.append(el('p', `Wrong if: ${v.invalidation}`, 'dr-wrong'));
    const acts = el('span', null, 'dr-acts'); acts.append(button('Edit', () => openSheet('note', { entry: e.id, sym: e.sym, thesis: v.thesis, wrong: v.invalidation, review: v.reviewOn ?? '' })), button('Archive', () => write('entries', (x) => setArchived(x, e.id, true), `Note on ${e.sym} archived. It stays in your backup.`)));
    li.append(body, acts); return li;
  }), 'No notes yet.');
}
const opened = new Set<string>();
const WORD: Record<string, string> = { waiting: 'Waiting for prices', pending: 'Enters at the next open', skipped: 'Not entered' };
function tradeRow(p: Paper, v: View) {
  const li = el('li', null, 'dt'), d = document.createElement('details'), sum = el('summary');
  d.open = opened.has(p.id); d.addEventListener('toggle', () => (d.open ? opened.add(p.id) : opened.delete(p.id)));
  const state = v.status === 'open' ? `Session ${v.sessions} of ${p.horizon}${v.ladder?.t1Hit ? ', target 1 reached' : ''}` : v.status === 'closed' ? `${v.reason}${v.exitT ? `, ${dayT(v.exitT)}` : ''}` : WORD[v.status] ?? v.status;
  const res = el('b', v.r != null ? rr(v.r) : '—', 'dt-r'); res.dataset.tone = tone(v.r);
  sum.append(line(p.sym, p.closedByUser && v.status !== 'closed' ? `Archived. ${state}` : state), res);
  const entry = v.entry ?? p.ref, top = entry + (p.targets?.t2R ?? 2) * (entry - p.stop), at = v.exit ?? v.mark ?? p.ref, pos = (x: number) => `${Math.max(0, Math.min(100, ((x - p.stop) / (top - p.stop)) * 100)).toFixed(1)}%`;
  if (top > p.stop && v.status !== 'skipped') { const w = el('span', null, 'dt-wire'); w.setAttribute('aria-hidden', 'true'); w.style.setProperty('--at', pos(at)); w.style.setProperty('--in', pos(entry)); w.append(el('u'), el('i')); if (v.status !== 'open') w.dataset.still = ''; sum.append(w); }
  const dl = el('dl', null, 'dt-facts'), fact = (k: string, x: string) => { const c = el('div'); c.append(el('dt', k), el('dd', x)); dl.append(c); };
  fact(v.entry ? 'Entry, after slippage' : 'Close when taken', rs(entry)); fact('Stop', rs(v.ladder?.stop ?? p.stop)); fact('Shares', String(v.ladder?.qtyLeft ?? p.qty));
  if (v.exit) fact('Exit', rs(v.exit)); else if (v.mark) fact(v.markKind === 'live' ? 'Delayed price' : 'Last close', rs(v.mark));
  if (v.pnl != null) fact('Paper result, after costs', `${v.pnl < 0 ? '−' : '+'}${rs(Math.abs(v.pnl))}`);
  if (p.targets && v.ladder) fact('Targets', `${rs(v.ladder.t1)} · ${rs(v.ladder.t2)}`);
  const body = el('div', null, 'dt-body'); body.append(dl);
  const why = v.skipReason ?? v.dataNote ?? (v.status === 'pending' ? 'It enters at the next session’s opening price. It is skipped if that is more than 2% above the close, or at or below the stop.' : v.basis === 'unverified' ? 'The saved close could not be matched to today’s price history, so a split or bonus may not be allowed for.' : null);
  if (why) body.append(el('p', why, 'df-note'));
  if (p.note) body.append(el('p', p.note, 'dr-wrong'));
  const acts = el('div', null, 'dr-acts');
  if (v.status === 'closed') acts.append(button('Write what you learned', () => openSheet('note', { sym: p.sym, thesis: `Paper trade: ${v.reason}, ${v.r != null ? rr(v.r) : 'no result'}. ` })));
  if (!p.closedByUser && v.status === 'open') acts.append(button('Archive', () => write('paper', (x) => archivePaper(x, p.id), `${p.sym} archived. The tracker still shows what the stop did.`)));
  acts.append(twice('Remove', () => write('paper', (x) => removePaper(x, p.id), `${p.sym} removed from your paper trades.`))); body.append(acts);
  d.append(sum, body); li.append(d); return li;
}
function drawPaper(pairs: [Paper, View][]) {
  const rank = (v: View) => ['open', 'pending', 'waiting', 'closed', 'skipped'].indexOf(v.status);
  put('desk-paper', [...pairs].sort((a, b) => rank(a[1]) - rank(b[1]) || b[0].takenAt - a[0].takenAt).map(([p, v]) => tradeRow(p, v)), 'No paper trades yet. Rehearse a stop first, then take the trade at the next open.');
  const box = $('#desk-score'); if (!box) return; const k = deskScore(pairs.map((x) => x[1])); box.hidden = !pairs.length; box.replaceChildren();
  for (const [a, b, t] of [['Open', `${k.open}${k.waiting ? ` + ${k.waiting} waiting` : ''}`, null], ['Open result', k.open ? rr(k.openR) : '—', k.openR], ['Finished', k.done ? `${k.won} of ${k.done} won` : '0', null], ['Finished result', k.done ? rr(k.doneR) : '—', k.doneR]] as [string, string, number | null][]) { const c = el('div'), dd = el('dd', b); if (t != null) dd.dataset.tone = tone(t); c.append(el('dt', a), dd); box.append(c); }
}
function write(part: Parameters<typeof updateDesk>[1], change: (s: State) => State, done: string) {
  const r = updateDesk(localStorage, part, change); say(r.ok ? done : r.reason); if (r.ok) changed(); return r;
}

/** Draws every list. What the closes showed is saved before it is drawn: a watch rule needs yesterday's close to see today's cross. */
export async function drawWork(s: State | null, current: () => boolean) {
  const live = s ?? ({ follows: [], watchRules: [], entries: [], plans: [], paper: [] } as unknown as State);
  drawNotes(live);
  put('desk-plans', live.plans.map((p) => { const li = el('li'); li.append(line(p.sym, `${p.status}, entry ₹${p.entry}, stop ₹${p.stop}, ${p.qty} shares${p.at ? `, written ${p.at.slice(0, 10)}` : ''}`)); return li; }), '');
  const plans = $('#desk-plans-box'); if (plans) plans.hidden = !live.plans.length;
  drawFollow(live, [], {}); drawPaper(live.paper.map((p) => [p, paperView(p, null)]));
  if (!s) { drawWatch(live); return; }
  const [rows, bySym, bars] = await Promise.all([live.follows.length || live.watchRules?.length ? rowsOf() : [], live.follows.length ? bookOf() : {}, barsOf(live.paper.map((p) => p.sym))]);
  if (!current()) return;
  const seen = checkRules(live.watchRules ?? [], rows);
  if (seen.changed) updateDesk(localStorage, 'watchRules', (x) => ({ ...x, watchRules: checkRules(x.watchRules ?? [], rows).rules }));
  const pairs = live.paper.map((p) => [p, paperView(p, bars(p.sym))] as [Paper, View]);
  const moved = pairs.filter(([p, v]) => bars(p.sym) && !v.dataNote && ['open', 'closed', 'skipped'].includes(v.status) && (p.lastView?.status !== v.status || p.lastView?.sessions !== v.sessions));
  if (moved.length) updateDesk(localStorage, 'paper', (x) => moved.reduce((acc, [p, v]) => recordPaperView(acc, p.id, v, new Date().toISOString()), x));
  drawWatch({ ...live, watchRules: seen.rules }); drawFollow(live, rows, bySym); drawPaper(pairs);
}

/* ---- the sheet: one form, three jobs ---- */
type Job = 'paper' | 'watch' | 'note';
let job: Job = 'paper', entryId: string | null = null, pick: ScreenRow | null = null, past = 0;
const field = <T extends HTMLInputElement = HTMLInputElement>(id: string) => $<T>(`#df-${id}`)!;
const num = (id: string) => { const t = field(id).value.replace(/[,₹\s]/g, ''); return t === '' ? NaN : Number(t); };
const TITLE: Record<Job, [string, string]> = { paper: ['Paper trade', 'Take the paper trade'], watch: ['Watch a level', 'Watch it'], note: ['Write a note', 'Save the note'] };
export function openSheet(j: Job, pre: { sym?: string; entry?: string; thesis?: string; wrong?: string; review?: string } = {}) {
  const box = $<HTMLDialogElement>('#desk-sheet'), form = $<HTMLFormElement>('#desk-form'); if (!box || !form) return;
  form.reset(); job = j; entryId = pre.entry ?? null; pick = null; $('#df-err')!.textContent = '';
  for (const f of form.querySelectorAll<HTMLElement>('[data-for]')) f.hidden = !f.dataset.for!.split(' ').includes(j);
  $('#desk-sheet-h')!.textContent = entryId ? 'Edit the note' : TITLE[j][0]; $('#df-go')!.textContent = TITLE[j][1];
  field('sym').value = pre.sym ?? ''; field('sym').readOnly = !!entryId; field('thesis').value = pre.thesis ?? ''; field('wrong').value = pre.wrong ?? '';
  field('review').value = pre.review ?? istDay(new Date(Date.now() + 14 * 864e5)); field('review').min = istDay();
  $('#df-hits')!.replaceChildren(); $('#df-close')!.textContent = ''; sums();
  if (!box.open) box.showModal();
  void rowsOf().then((rows) => { if (pre.sym) choose(rows.find((r) => r.sym === pre.sym) ?? null); else if (!rows.length) $('#df-close')!.textContent = 'The list of names could not be read. Try again when you are online.'; });
  if (!pre.sym) field('sym').focus();
}
const suggest = async () => {
  const q = field('sym').value.trim().toUpperCase(), box = $('#df-hits')!; if (!q) { box.replaceChildren(); return; }
  const rows = await rowsOf(), score = (r: ScreenRow) => (r.sym === q ? 0 : r.sym.startsWith(q) ? 1 : r.name.toUpperCase().startsWith(q) ? 2 : r.sym.includes(q) || r.name.toUpperCase().includes(q) ? 3 : 9);
  if (field('sym').value.trim().toUpperCase() !== q) return;
  const hits = rows.map((r) => [score(r), r] as const).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].sym.length - b[1].sym.length).slice(0, 4).map((x) => x[1]);
  box.replaceChildren(...hits.map((r) => { const b = button('', () => choose(r), 'df-hit'); b.append(el('b', r.sym), el('small', r.name)); return b; }));
  if (!hits.length) box.append(el('p', 'No covered name matches that.', 'df-note'));
};
function choose(r: ScreenRow | null) {
  pick = r; $('#df-hits')!.replaceChildren(); const note = $('#df-close')!;
  if (!r) { note.textContent = job === 'note' ? '' : 'This name is not in the covered list.'; sums(); return; }
  field('sym').value = r.sym; note.textContent = `${r.name.replace(/\.$/, '')}. Last close ${rs(r.price)}${r.last_date ? ` on ${day(r.last_date)}` : ''}${r.rsi != null ? `, RSI ${r.rsi}` : ''}.`;
  if (job === 'watch' && !field('level').value) field('level').placeholder = String(field<any>('kind').value.startsWith('rsi') ? 70 : r.price);
  if (job === 'paper') { setPct(Math.max(1, Math.min(20, Math.round((r.atr_pct ?? 3) * 2 * 2) / 2))); void barsOf([r.sym]).then(() => { if (pick === r) replay(); }); }
  sums();
}
function setPct(pct: number) { if (!pick) return; field('range').value = String(pct); field('stop').value = (Math.round(pick.price * (1 - pct / 100) * 20) / 20).toFixed(2); }
function sums() {
  const box = $('#df-sums')!, go = $<HTMLButtonElement>('#df-go')!; box.replaceChildren(); $('#df-pct')!.textContent = ''; go.disabled = false;
  if (job !== 'paper') return;
  const stop = num('stop'), risk = num('risk'), px = pick?.price ?? NaN, qty = paperSize(px, stop, risk); go.disabled = !(qty > 0);
  if (!pick) return;
  if (stop > 0 && stop < px) $('#df-pct')!.textContent = `${((1 - stop / px) * 100).toFixed(1)}% below the close`;
  const add = (k: string, v: string) => { const c = el('div'); c.append(el('dt', k), el('dd', v)); box.append(c); };
  if (!(stop < px)) { box.append(el('p', 'The stop has to be below the last close.', 'df-note')); return; }
  if (!qty) { box.append(el('p', 'At this stop the money at risk does not cover one share. Raise it, or tighten the stop.', 'df-note')); return; }
  add('Shares', qty.toLocaleString('en-IN')); add('Paper money used', rs(qty * px, 0)); add('Targets, 1R and 2R', `${rs(px + (px - stop))} · ${rs(px + 2 * (px - stop))}`); add('Ends after', `${HORIZON} sessions`);
}
function replay() {
  const box = $('#df-bars'), text = $('#df-past'); if (!box || !text || !pick) return;
  const pct = (1 - num('stop') / pick.price) * 100, r = rehearse(toBars(barsAt.get(pick.sym)?.x), pct), n = r.runs.length;
  if (!n) { box.replaceChildren(); text.textContent = barsAt.has(pick.sym) ? 'Not enough past sessions to rehearse this stop.' : 'Past prices are not available now.'; return; }
  const most = Math.max(1, ...r.runs.map((x) => Math.abs(x.r)));
  box.replaceChildren(...r.runs.map((x, i) => { const b = el('i'); b.dataset.tone = tone(x.r); b.style.setProperty('--h', String(Math.max(0.04, Math.abs(x.r) / most))); b.style.setProperty('--i', String(i)); return b; }));
  box.classList.toggle('again', past++ > 0);
  text.textContent = `${n} past starts since ${dayT(r.runs[0].day)}: ${r.stopped} hit the stop. Middle result ${rr(r.median!)}, from ${rr(r.worst!)} to ${rr(r.best!)}, after costs. The starts overlap and share one stock’s past, so this is a description, not odds.`;
}
function submit(event: Event) {
  event.preventDefault(); const err = $('#df-err')!, box = $<HTMLDialogElement>('#desk-sheet')!, sym = (pick?.sym ?? field('sym').value.trim().toUpperCase()); err.textContent = '';
  const fail = (t: string, id?: string) => { err.textContent = t; if (id) field(id).focus(); };
  if (!SYMBOL.test(sym) || (job !== 'note' && !pick)) return fail('Pick a name from the list.', 'sym');
  let r: ReturnType<typeof updateDesk>, done = '';
  if (job === 'paper') {
    const stop = num('stop'), qty = paperSize(pick!.price, stop, num('risk')); if (!qty) return fail('Set a stop below the close and the money to put at risk.', 'stop');
    let ok = true; r = updateDesk(localStorage, 'paper', (s) => { const t = takePaper(s, { sym, engine: 'yours', asOf: pick!.last_date ?? istDay(), ref: pick!.price, stop, horizon: HORIZON, qty, targets: TARGETS }); ok = t.ok; return t.s; });
    if (r.ok && !ok) return fail(`You already have a paper trade running in ${sym}.`); done = `${sym} enters your paper trades at the next open.`;
  } else if (job === 'watch') {
    const level = num('level'), kind = field<any>('kind').value; if (!(level > 0) || (kind.startsWith('rsi') && level > 100)) return fail(kind.startsWith('rsi') ? 'RSI runs from 0 to 100.' : 'Enter the level to watch.', 'level');
    if ((JSON.parse(localStorage.getItem('tripwire:v1') ?? '{}').watchRules?.length ?? 0) >= 100) return fail('A Desk holds 100 watched levels. Remove one first.');
    r = updateDesk(localStorage, 'watchRules', (s) => ({ ...s, watchRules: [{ id: uid(), sym, kind, level, created: istDay() }, ...(s.watchRules ?? [])] })); done = `Watching ${sym}.`;
  } else {
    const thesis = field('thesis').value.trim(); if (thesis.length < 3) return fail('Write a line first.', 'thesis');
    const review = field('review').value || null, edit = { thesis, invalidation: field('wrong').value.trim(), reviewOn: review };
    r = updateDesk(localStorage, 'entries', (s) => { const e = entryId && s.entries.find((x) => x.id === entryId); if (e) { const { at: _, ...v } = current(e); return editEntry(s, e.id, { ...v, ...edit }); } return addEntry(s, sym, { support: '', counter: '', decision: '', trigger: '', ...edit }).s; }); done = `Note on ${sym} saved.`;
  }
  if (!r.ok) return fail(r.reason);
  box.close(); say(done); changed(); navigator.vibrate?.(8);
  $(job === 'paper' ? '#t-h' : job === 'watch' ? '#w-h' : '#j-h')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
const bound = new WeakSet<Element>(); let timer: ReturnType<typeof setInterval> | undefined;
function init() {
  const box = $<HTMLDialogElement>('#desk-sheet'); clearInterval(timer); if (!box || bound.has(box)) return; bound.add(box);
  box.addEventListener('click', (e) => { if (e.target === box || (e.target as Element).closest('[data-desk-close]')) box.close(); });
  for (const b of document.querySelectorAll<HTMLElement>('[data-desk-open]')) b.addEventListener('click', () => openSheet(b.dataset.deskOpen as Job));
  $('#desk-form')!.addEventListener('submit', submit);
  field('sym').addEventListener('input', () => { pick = null; $('#df-close')!.textContent = ''; sums(); void suggest(); });
  field('range').addEventListener('input', () => { setPct(Number(field('range').value)); sums(); replay(); });
  field('stop').addEventListener('input', () => { if (pick) { const p = (1 - num('stop') / pick.price) * 100; if (p > 0) field('range').value = String(p); } sums(); replay(); });
  field('risk').addEventListener('input', sums);
  field('kind').addEventListener('change', () => { field('level').value = ''; if (pick) field('level').placeholder = String(field<any>('kind').value.startsWith('rsi') ? 70 : pick.price); });
  timer = setInterval(() => { if (document.visibilityState === 'visible' && !box.open && nseClockOpen(Date.now()) && $('#desk-paper .dt')) changed(); }, 60e3);
  const want = new URLSearchParams(location.search).get('practise')?.toUpperCase();
  if (want && SYMBOL.test(want)) { history.replaceState(history.state, '', location.pathname); openSheet('paper', { sym: want }); }
}
init();
document.addEventListener('astro:page-load', init);

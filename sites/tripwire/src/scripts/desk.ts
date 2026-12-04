// My Desk, on this device (the new Tripwire, 2 Dec 2026). Reads the same saved state as before (localStorage "tripwire:v1"), so nothing anyone
// saved is lost: followed names, watch rules (checked against the published screen's dated closes, never a live quote), plans, journal
// entries and paper trades. Backup downloads the state in the old export format; restore accepts that file and keeps the previous copy under
// "tripwire:v1:earlier". Every value is written with textContent: nothing saved here is ever parsed as HTML.
import { checkWatchRules } from '@tw/watchrules.ts';
import { checkBackup } from '@tw/store.ts';
import { backupName, download, downloadBackup } from '@tw/backupfile.ts';
import { FOLLOW_CHANGED } from '../lib/desk-follow.ts';
import { DESK_KEY, restoreDesk } from '../lib/desk-restore.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const el = (tag: string, text?: string, cls?: string) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const read = () => {
  try {
    const raw = localStorage.getItem(DESK_KEY);
    const backup = raw === null ? null : checkBackup(raw);
    return { raw, state: backup?.ok ? backup.state : null, blocked: false };
  } catch { return { raw: null, state: null, blocked: true }; }
};
let downloadPrepared = false;
function drawFollows(names: string[]) {
  const box = $('#desk-follow'); if (!box) return;
  box.replaceChildren();
  if (!names.length) { box.append(el('p', 'You follow no names on this device.', 'pad empty')); return; }
  const list = el('ul', undefined, 'rows');
  list.setAttribute('role', 'list');
  for (const sym of names) {
    const li = el('li', undefined, 'desk-follow-row');
    const button = el('button', undefined, 'follow-toggle');
    button.setAttribute('type', 'button');
    button.setAttribute('aria-label', `Follow ${sym}`);
    button.setAttribute('aria-pressed', 'true');
    button.dataset.deskFollow = sym;
    const icon = el('span', '★'); icon.dataset.followIcon = ''; icon.setAttribute('aria-hidden', 'true');
    const label = el('span', 'Following'); label.dataset.followLabel = '';
    button.append(icon, label);
    li.append(el('b', sym), button); list.append(li);
  }
  box.append(list);
}
const KIND: Record<string, string> = { 'price-above': 'closes above ₹', 'price-below': 'closes below ₹', 'rsi-above': 'RSI above ', 'rsi-below': 'RSI below ' };
function list(id: string, rows: [string, string][], empty: string) {
  const box = $(`#${id}`); if (!box) return; box.replaceChildren();
  if (!rows.length) { box.append(el('p', empty, 'pad empty')); return; }
  const ul = el('ul', undefined, 'rows'); ul.setAttribute('role', 'list');
  for (const [a, b] of rows) { const li = el('li'); const s = el('span'); s.append(el('b', a), el('small', b)); li.append(s); ul.append(li); }
  box.append(ul);
}
let generation = 0;
async function render() {
  const seq = ++generation;
  const { raw, state: s, blocked } = read();
  const desk = $('.desk');
  if (desk) desk.dataset.deskState = s ? 'ready' : blocked ? 'blocked' : raw === null ? 'empty' : 'unreadable';
  const word = (n: number, singular: string, plural = `${singular}s`) => `${n} ${n === 1 ? singular : plural}`;
  const summary = $('#desk-sum');
  if (summary) summary.textContent = s ? `On this device: ${s.follows.length} followed, ${word(s.watchRules?.length ?? 0, 'watch rule')}, ${word(s.plans.length, 'plan')}, ${word(s.entries.length, 'journal entry', 'journal entries')}, ${word(s.paper.length, 'paper trade')}.`
    : blocked ? 'This browser is blocking access to saved Desk data.'
    : raw !== null ? 'Saved data could not be read and has not been changed. Download a recovery copy before trying a restore.'
    : 'Nothing is saved on this device yet. Follow a name, or restore a Tripwire backup.';
  drawFollows(s?.follows ?? []);
  const nudge = $('#desk-first-backup'); if (nudge) nudge.hidden = downloadPrepared || !s?.follows.length;
  let rules = s?.watchRules ?? [];
  if (rules.length) {
    try { const reply = await fetch('/data/screen.json'); if (reply.ok) { const j = await reply.json(); rules = checkWatchRules(rules, j.rows ?? []); } } catch { /* listed unchecked */ }
  }
  if (seq !== generation) return;
  list('desk-watch', rules.map((w) => [w.sym, `${KIND[w.kind] ?? w.kind}${w.level}${w.tripped ? `: tripped on ${w.tripped}` : w.day ? `: not yet, checked on the close of ${w.day}` : ': not checked'}`]), 'No watch rules on this device.');
  list('desk-plans', (s?.plans ?? []).map((p) => [p.sym, `${p.status}, entry ₹${p.entry}, stop ₹${p.stop}, ${p.qty} shares${p.at ? `, written ${p.at.slice(0, 10)}` : ''}`]), 'No plans on this device.');
  list('desk-journal', (s?.entries ?? []).filter((e) => !e.archived).map((e) => { const v = e.versions.at(-1); return [e.sym, `${e.created.slice(0, 10)}: ${(v?.thesis ?? '').slice(0, 160)}`]; }), 'No journal entries on this device.');
  list('desk-paper', (s?.paper ?? []).map((p) => [p.sym, `${typeof p.engine === 'string' && p.engine ? p.engine : 'your own'}${typeof p.asOf === 'string' && p.asOf ? `, from ${p.asOf.slice(0, 10)}` : ''}`]), 'No paper trades of your own on this device.');
}
/* Navigation-aware (Wave 4): the Desk's element bindings attach once per element (the WeakSet remembers),
   the document/window listeners attach once per session, and the render runs again for every page the
   router lands on — the render only ever reads this device's saved state and rewrites the Desk's lists. */
const boundEls = new WeakSet<Element>();
let listenersBound = false;
function bindDesk() {
  const backup = $('#desk-backup');
  if (backup && !boundEls.has(backup)) {
    boundEls.add(backup);
    backup.addEventListener('click', () => {
      const { raw, state, blocked } = read();
      const msg = $('#desk-msg'); if (!msg) return;
      if (blocked) { msg.textContent = 'Could not access this browser’s saved Desk.'; return; }
      if (raw === null) { msg.textContent = 'There is nothing saved on this device to back up.'; return; }
      try {
        if (state) {
          downloadBackup(state);
          downloadPrepared = true;
          const nudge = $('#desk-first-backup'); if (nudge) nudge.hidden = true;
        }
        else download(backupName().replace('tripwire-backup-', 'tripwire-desk-recovery-'), raw, 'application/json');
        msg.textContent = state ? 'Backup sent to your browser. Check Downloads for the file.' : 'Raw recovery copy sent to your browser. Check Downloads for the file.';
      } catch { msg.textContent = 'Could not prepare a backup file. Your saved Desk was not changed.'; }
    });
  }
  const file = $<HTMLInputElement>('#desk-restore');
  const restore = $<HTMLButtonElement>('#desk-open-restore');
  if (restore && !boundEls.has(restore)) {
    boundEls.add(restore);
    restore.addEventListener('click', () => {
      if (!file) return;
      try { if (typeof file.showPicker === 'function') { file.showPicker(); return; } }
      catch { /* the standard native click works where showPicker is unavailable */ }
      file.click();
    });
  }
  if (file && !boundEls.has(file)) {
    boundEls.add(file);
    file.addEventListener('change', async () => {
      const f = file.files?.[0], msg = $('#desk-msg'); if (!f || !msg || !restore || restore.disabled) return;
      restore.disabled = true;
      try {
        const result = restoreDesk(localStorage, await f.text());
        msg.textContent = result.ok ? (result.earlierKept ? 'Restored. A previous Desk copy is kept on this device.' : 'Restored to this device.') : result.reason;
        if (result.ok) document.dispatchEvent(new CustomEvent(FOLLOW_CHANGED));
      } catch { msg.textContent = 'Could not read the file or access saved Desk data. Nothing was changed.'; }
      finally { restore.disabled = false; file.value = ''; }
    });
  }
}
function init() {
  bindDesk();
  if (!listenersBound) {
    listenersBound = true;
    document.addEventListener(FOLLOW_CHANGED, () => void render());
    window.addEventListener('storage', (event) => { if (event.key === null || event.key === DESK_KEY) void render(); });
  }
  void render();
}
init();
document.addEventListener('astro:page-load', init);

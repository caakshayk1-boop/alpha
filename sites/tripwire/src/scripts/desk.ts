// My Desk, on this device (the new Tripwire, 2 Dec 2026). Reads the same saved state as before (localStorage "tripwire:v1"), so nothing anyone
// saved is lost: followed names, watch rules (checked against the published screen's dated closes, never a live quote), plans, journal
// entries and paper trades. Backup downloads the state in the old export format; restore accepts that file and keeps the previous copy under
// "tripwire:v1:earlier". Every value is written with textContent: nothing saved here is ever parsed as HTML.
import { checkBackup } from '@tw/store.ts';
import { backupName, download, downloadBackup } from '@tw/backupfile.ts';
import { FOLLOW_CHANGED } from '../lib/desk-follow.ts';
import { DESK_KEY, restoreDesk } from '../lib/desk-restore.ts';
import { drawWork } from './desk-work.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const read = () => {
  try {
    const raw = localStorage.getItem(DESK_KEY);
    const backup = raw === null ? null : checkBackup(raw);
    return { raw, state: backup?.ok ? backup.state : null, blocked: false };
  } catch { return { raw: null, state: null, blocked: true }; }
};
let downloadPrepared = false;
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
  const nudge = $('#desk-first-backup'); if (nudge) nudge.hidden = downloadPrepared || !s?.follows.length;
  if (seq !== generation) return;
  await drawWork(s, () => seq === generation);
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

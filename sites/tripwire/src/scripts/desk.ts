// My Desk, on this device (the new Tripwire, 2 Dec 2026). Reads the same saved state as before (localStorage "tripwire:v1"), so nothing anyone
// saved is lost: followed names, watch rules (checked against the published screen's dated closes, never a live quote), plans, journal
// entries and paper trades. Backup downloads the state in the old export format; restore accepts that file and keeps the previous copy under
// "tripwire:v1:earlier". Every value is written with textContent: nothing saved here is ever parsed as HTML.
import { checkWatchRules, validWatchRules, type WatchRule } from '@tw/watchrules.ts';
const KEY = 'tripwire:v1';
type State = { follows?: string[]; watchRules?: WatchRule[]; plans?: { sym: string; status: string; entry: number; stop: number; qty: number; at: string }[]; entries?: { sym: string; created: string; archived: boolean; versions: { text?: string; note?: string }[] }[]; paper?: { sym: string; engine?: string; at?: string; asOf?: string }[] };
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const el = (tag: string, text?: string, cls?: string) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const read = (): State | null => { try { const t = localStorage.getItem(KEY); return t ? (JSON.parse(t) as State) : null; } catch { return null; } };
const KIND: Record<string, string> = { 'price-above': 'closes above ₹', 'price-below': 'closes below ₹', 'rsi-above': 'RSI above ', 'rsi-below': 'RSI below ' };
function list(id: string, rows: [string, string][], empty: string) {
  const box = $(`#${id}`); if (!box) return; box.replaceChildren();
  if (!rows.length) { box.append(el('p', empty, 'pad empty')); return; }
  const ul = el('ul', undefined, 'rows'); ul.setAttribute('role', 'list');
  for (const [a, b] of rows) { const li = el('li'); const s = el('span'); s.append(el('b', a), el('small', b)); li.append(s); ul.append(li); }
  box.append(ul);
}
async function render() {
  const s = read(); const n = (x?: unknown[]) => (Array.isArray(x) ? x.length : 0);
  const sum = $('#desk-sum'); if (sum) sum.textContent = s ? `On this device: ${n(s.follows)} followed, ${n(s.watchRules)} watch rules, ${n(s.plans)} plans, ${n(s.entries)} journal entries, ${n(s.paper)} paper trades.` : 'Nothing is saved on this device yet. Restore a backup below, or start by following names from the entries.';
  list('desk-follow', (s?.follows ?? []).map((x) => [x, 'Followed']), 'You follow no names on this device.');
  let rules = validWatchRules(s?.watchRules) ? s!.watchRules! : [];
  if (rules.length) { try { const j = await (await fetch('/data/screen.json')).json(); rules = checkWatchRules(rules, j.rows ?? []); } catch { /* listed unchecked */ } }
  list('desk-watch', rules.map((w) => [w.sym, `${KIND[w.kind] ?? w.kind}${w.level}${w.tripped ? `: tripped on ${w.tripped}` : w.day ? `: not yet, checked on the close of ${w.day}` : ': not checked'}`]), 'No watch rules on this device.');
  list('desk-plans', (s?.plans ?? []).map((p) => [p.sym, `${p.status}, entry ₹${p.entry}, stop ₹${p.stop}, ${p.qty} shares, written ${p.at.slice(0, 10)}`]), 'No plans on this device.');
  list('desk-journal', (s?.entries ?? []).filter((e) => !e.archived).map((e) => { const v = e.versions?.at(-1) ?? {}; return [e.sym, `${e.created.slice(0, 10)}: ${String(v.text ?? v.note ?? '').slice(0, 160)}`]; }), 'No journal entries on this device.');
  list('desk-paper', (s?.paper ?? []).map((p) => [p.sym, `${p.engine ?? 'your own'}${p.asOf ?? p.at ? `, from ${(p.asOf ?? p.at)!.slice(0, 10)}` : ''}`]), 'No paper trades of your own on this device.');
}
$('#desk-backup')?.addEventListener('click', () => {
  const s = read(); const msg = $('#desk-msg'); if (!s) { if (msg) msg.textContent = 'There is nothing saved on this device to back up.'; return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'tripwire', exported: new Date().toISOString(), ...s }, null, 1)], { type: 'application/json' }));
  a.download = `tripwire-desk-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove();
  try { localStorage.setItem(`${KEY}:lastbackup`, new Date().toISOString()); } catch { /* not recorded */ }
  if (msg) msg.textContent = 'Backup downloaded.';
});
$<HTMLInputElement>('#desk-restore')?.addEventListener('change', async (ev) => {
  const f = (ev.target as HTMLInputElement).files?.[0]; const msg = $('#desk-msg'); if (!f) return;
  try { const d = JSON.parse(await f.text()); if (!d || typeof d !== 'object' || (d.app !== undefined && d.app !== 'tripwire') || typeof d.v !== 'number') throw new Error('not a Tripwire backup');
    const { app: _a, exported: _e, ...state } = d; const prev = localStorage.getItem(KEY); if (prev) localStorage.setItem(`${KEY}:earlier`, prev);
    localStorage.setItem(KEY, JSON.stringify(state)); if (msg) msg.textContent = 'Restored. The previous copy is kept on this device.'; render();
  } catch (e) { if (msg) msg.textContent = `That file could not be restored: ${(e as Error).message}. Nothing was changed.`; }
});
render();

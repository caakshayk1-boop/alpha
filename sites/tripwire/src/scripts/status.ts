// Data status: how many sessions behind each source is, against the last finished session, worked out now in the browser (Tripwire's calendar).
import { lastFinishedSession, sessionsBetween } from '@tw/calendar.ts';
const last = lastFinishedSession(Date.now());
for (const tr of document.querySelectorAll<HTMLElement>('.status-row[data-asof]')) {
  const cell = tr.querySelector<HTMLElement>('[data-state]'); const d = tr.dataset.asof; if (!cell) continue;
  if (!d) { cell.textContent = 'Not available'; continue; }
  if (d > last) { cell.textContent = 'Ahead of the last finished session'; tr.dataset.state = 'warn'; continue; }
  const n = d === last ? 0 : sessionsBetween(d, last);
  const partial = tr.hasAttribute('data-partial');
  cell.textContent = n === 0 ? (partial ? 'Current file, incomplete row dates' : 'Current') : n === 1 ? 'One session behind' : `${n} sessions behind`;
  tr.dataset.state = n === 0 && !partial ? 'ok' : n <= 1 ? 'warn' : 'bad';
}

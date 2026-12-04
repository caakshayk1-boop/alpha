// Data status: how many sessions behind each source is, against the last finished session, worked out now in the browser (Tripwire's calendar).
// Navigation-aware (Wave 4): the verdicts are recomputed for each page the router lands on; the pass only writes
// the same verdicts again, so repeating it on one document is harmless.
import { covered, isTradingDay, istClock, lastFinishedSession, sessionsBetween } from '@tw/calendar.ts';

function init() {
  const now = Date.now();
  const last = lastFinishedSession(now);
  for (const tr of document.querySelectorAll<HTMLElement>('.status-row[data-asof]')) {
    const cell = tr.querySelector<HTMLElement>('[data-state]'); const d = tr.dataset.asof; if (!cell) continue;
    if (!d) { cell.textContent = 'Not available'; continue; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !Number.isFinite(Date.parse(d + 'T00:00:00Z')) ||
      new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) !== d) {
      cell.textContent = 'Market date invalid'; tr.dataset.state = 'bad'; continue;
    }
    if (!covered(istClock(now).day) || !covered(d) || !covered(last) || !isTradingDay(d)) {
      cell.textContent = 'Session freshness not verified'; tr.dataset.state = 'warn'; continue;
    }
    if (d > last) { cell.textContent = 'Ahead of the last finished session'; tr.dataset.state = 'warn'; continue; }
    const n = d === last ? 0 : sessionsBetween(d, last);
    const partial = tr.hasAttribute('data-partial');
    cell.textContent = n === 0 ? (partial ? 'Current date, incomplete coverage' : 'Current') : n === 1 ? 'One session behind' : `${n} sessions behind`;
    tr.dataset.state = n === 0 && !partial ? 'ok' : n <= 1 ? 'warn' : 'bad';
  }
}
init();
document.addEventListener('astro:page-load', init);

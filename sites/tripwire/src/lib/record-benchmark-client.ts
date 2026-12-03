import { isTradingDay, lastFinishedSession } from '@tw/calendar.ts';
import { dir, pct } from './fmt.ts';
import { indexBars, matchedNiftyReturn } from './record-benchmark.mjs';

export async function updateRecordBenchmark(): Promise<void> {
  const cells = document.querySelectorAll<HTMLElement>('[data-record-benchmark]');
  const status = document.querySelector<HTMLElement>('[data-record-benchmark-status]');
  if (!cells.length) return;
  let count = 0;
  try {
    const response = await fetch('/api/chart?s=NIFTY50', { signal: AbortSignal.timeout(6500) });
    const bars = indexBars(response.ok ? await response.json() : null, lastFinishedSession(), isTradingDay);
    for (const cell of cells) {
      const match = matchedNiftyReturn(bars, cell.dataset.entryDay, cell.dataset.exitDay);
      if (match === null) continue;
      cell.textContent = pct(match, 2);
      cell.classList.add(dir(match));
      count++;
    }
  } catch { /* Leave an explicit unavailable cell when the source or browser cannot supply the series. */ }
  if (status) {
    const total = document.querySelectorAll('[data-benchmark-cell]').length;
    status.textContent = count ? `Available for ${count} of ${total} closed trades.` : 'The matching index sessions are unavailable right now.';
  }
}

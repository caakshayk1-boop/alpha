/** "What changed since your last visit", for the closed book only: the browser remembers the historical net R and the
 *  close count it last saw (this device, nothing leaves it) and the scoreboard gains one chip with the difference.
 *  The chip sits outside every record table and carries no motion — a record does not celebrate. A first visit, an
 *  unchanged record, or blocked storage simply shows no chip; the figures on the page are the site's own, untouched.
 *  Navigation-aware (Wave 4): the pass also runs on astro:page-load, and it is safe to repeat on one document —
 *  the first pass writes the seen state it then reads back, so a second pass can never add a second chip. */
import { saveVerified } from '@askakshay/ui/storage';

const KEY = 'tripwire:record-seen:v1';

interface Seen { total: number; n: number }

function readSeen(): Seen | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Seen | null;
    return v && Number.isFinite(v.total) && Number.isFinite(v.n) ? v : null;
  } catch { return null; }
}

function init() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-record-total]')) {
    const total = Number(el.dataset.recordTotal);
    const n = Number(el.dataset.recordN);
    if (!Number.isFinite(total) || !Number.isFinite(n)) continue;
    const prev = readSeen();
    if (prev && (prev.total !== total || prev.n !== n)) {
      const d = Math.round((total - prev.total) * 100) / 100;
      const chip = document.createElement('span');
      chip.className = `delta-chip ${d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}`;
      chip.style.marginTop = '8px';
      const dn = n - prev.n;
      chip.textContent = `${d > 0 ? '+' : ''}${d.toFixed(2)}R since your last visit${dn > 0 ? ` · ${dn} more ${dn === 1 ? 'close' : 'closes'}` : ''}`;
      el.append(chip);
    }
    saveVerified(KEY, JSON.stringify({ total, n } satisfies Seen), window.localStorage); /* a verified save; read-only device: no chip next time either */
  }
}
init();
document.addEventListener('astro:page-load', init);

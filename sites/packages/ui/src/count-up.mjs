/** Count-up = changed (master document §3.5). A hero figure marked with data-count-up animates from the value this
 *  browser last saw (kept under data-count-key) to today's value — or from zero on a first visit — over 300ms.
 *  It is for hero figures only: never attach it to a record table, a loss or a correction. Reduced motion and
 *  non-numeric values render the final figure immediately, exactly as the server wrote it. */

const DURATION = 300;

function formatLike(template, value) {
  // Re-render `value` in the shape of the server-rendered text: same grouping, same decimals, same affixes.
  const m = /^(.*?)(\d[\d,]*\.?\d*)(.*)$/.exec(template);
  if (!m) return template;
  const [, pre, num, post] = m;
  const decimals = num.includes('.') ? num.split('.')[1].length : 0;
  const body = value.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return pre + body + post;
}

export function initCountUps(scope = document) {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  for (const el of scope.querySelectorAll('[data-count-up]:not([data-count-ready])')) {
    el.dataset.countReady = '';
    const target = Number(el.dataset.countUp);
    if (!Number.isFinite(target)) continue;
    const template = el.textContent ?? '';
    const key = el.dataset.countKey;
    let from = 0;
    if (key) {
      try {
        const seen = Number(window.localStorage.getItem(key));
        if (Number.isFinite(seen) && seen !== target) from = seen;
        window.localStorage.setItem(key, String(target));
      } catch { /* storage is a bonus; the figure itself is server-rendered */ }
    }
    if (reduce || from === target) continue;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / DURATION);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatLike(template, from + (target - from) * eased);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = template;
    };
    requestAnimationFrame(step);
  }
}

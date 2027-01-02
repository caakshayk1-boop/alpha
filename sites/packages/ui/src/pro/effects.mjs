/** Pro effects (2 Jan 2027, the full revamp AK asked for: "more modern look, motions, effects").
 *  Layered on the Pro shell's own rise and count-up, on all three sites. Every effect here is decoration on
 *  content that is already visible: nothing is hidden in CSS, nothing runs when the reader has reduced motion
 *  on, and the market-hours glow follows the one NSE calendar (holidays included), so it stops at the close.
 *  None of it touches a figure, a rule or a ledger. */
import { sessionPhase } from '../tape-state.mjs';

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 'open' between 09:15 and 15:30 IST on trading days, else 'closed' (pre-open and the closing auction count
 *  as open for the pulse, because quotes still move). */
export function marketClass(now = new Date()) {
  const p = sessionPhase(now);
  return p === 'closed' ? 'closed' : 'open';
}

/** The length to draw a line over, or 0 when the path is not a chart line worth drawing. */
export function drawLength(len, strokeWidth) {
  if (!Number.isFinite(len) || len < 60) return 0;
  if (Number.isFinite(strokeWidth) && strokeWidth > 6) return 0;
  return Math.ceil(len);
}

const drawn = new WeakSet();
const CHART = ':is(.card,.panel,.hero,.mh,.kit-sec,.tw-rec,.nb-bands,.rb-book,.price-map) svg :is(path,polyline)';

function drawOne(el) {
  if (drawn.has(el)) return;
  drawn.add(el);
  const cs = getComputedStyle(el);
  if (cs.stroke === 'none' || cs.strokeDasharray !== 'none') return;
  const fill = cs.fill;
  if (fill && fill !== 'none' && !/rgba\(.*,\s*0\)$/.test(fill) && fill !== 'transparent') return;
  let len = 0;
  try { len = el.getTotalLength(); } catch { return; }
  const L = drawLength(len, parseFloat(cs.strokeWidth));
  if (!L) return;
  el.animate(
    [{ strokeDasharray: `${L} ${L}`, strokeDashoffset: L }, { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0 }],
    { duration: 900, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
  );
}

let io = null;
/** Chart lines draw themselves in the first time they scroll into view. */
export function drawCharts(scope = document) {
  if (still() || typeof IntersectionObserver === 'undefined') return;
  io ||= new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) { io.unobserve(e.target); drawOne(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of scope.querySelectorAll(CHART)) if (!drawn.has(el)) io.observe(el);
}

let started = false;
/** Once per page: the market class on <html>, refreshed each minute, and the pointer spotlight on cards. */
export function initEffects() {
  if (started || typeof document === 'undefined') return;
  started = true;
  const doc = document.documentElement;
  const mark = () => { doc.dataset.mkt = marketClass(); };
  mark();
  setInterval(mark, 60_000);
  doc.classList.add('fx');

  // A soft light follows the pointer across cards on a computer. Phones have no hover, so it never runs there.
  if (typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let card = null;
    document.addEventListener('pointermove', (e) => {
      const next = e.target.closest?.('.card, .panel, .fact, .kit-sec, .tw-rec');
      if (card && card !== next) card.classList.remove('fx-lit');
      card = next;
      if (!card || still()) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
      card.classList.add('fx-lit');
    }, { passive: true });
  }
}

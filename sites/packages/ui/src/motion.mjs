/** The motion kit (DESIGN.md §13.6, AOTP-Clean Wave 1, 6 Dec 2026): the family's one reveal,
 *  the header's gain and the hero sheen's scroll link — the small, named inventory §13.6 spends
 *  the motion budget on, identical on all three sites. Everything here is an enhancement layered
 *  on visible content: this module never hides anything in CSS, arms nothing when motion is
 *  reduced or IntersectionObserver is absent, and keeps no state beyond the page-view (the
 *  once-only set is an in-memory WeakSet — no storage key exists for it, by design).
 *
 *  The pure half (REVEAL_SPEC, armDecision, gainAt, sheenAngleAt) is unit-tested; the init half
 *  runs only in a browser and is proven by test/aotp-kit.browser.cjs. */

/** The reveal's fixed shape (§13.6.2): 8px rise + fade, the --d-enter duration on the family's
 *  ease-out curve, fired when 15% of the section is visible. These are constants, not options:
 *  a second reveal shape in the family is a defect. The easing string is --ease-out's value
 *  (playbook.css --ease-enter, aliased by tokens.css) written out, because WAAPI takes a string,
 *  not a var(). */
export const REVEAL_SPEC = Object.freeze({
  distancePx: 8,
  durationMs: 300,
  threshold: 0.15,
  easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
});

/** Should this section be armed for the reveal? Only when all three hold: motion is allowed,
 *  an observer exists to fire it, and the section is not already in the reader's view (a section
 *  on the first screen never animates — it is simply there, like AOTP's headline at first
 *  paint). Any other answer leaves the section exactly as the server painted it: fully visible. */
export function armDecision({ reducedMotion = false, hasObserver = false, inView = true } = {}) {
  if (reducedMotion || !hasObserver || inView) return 'static';
  return 'arm';
}

/** The header's gain (§13.6.3): 0 at the top of the cover, 1 once the cover has scrolled away,
 *  linear in between — the gain is gradual across the cover's height, a function of scroll
 *  position only, with no timing of its own. A missing or zero-height cover gains instantly
 *  (the separated state is the safe resting state past no cover at all). */
export function gainAt(scrollY, coverHeight) {
  if (!(coverHeight > 0)) return scrollY > 0 ? 1 : 0;
  return Math.min(1, Math.max(0, scrollY / coverHeight));
}

/** The hero sheen's angle (§13.6.6): the conic sheen turns half a circle across the hero's own
 *  height of scrolling, then rests — light follows the scroll, it never loops or drifts. */
export function sheenAngleAt(scrollY, heroHeight) {
  if (!(heroHeight > 0)) return 0;
  return Math.round(Math.min(1, Math.max(0, scrollY / heroHeight)) * 180 * 100) / 100;
}

/** The persistent strip's condense gain (§13.7): 0 while the strip sits in the page flow at or
 *  below its natural place, 1 once the scroll has carried it a full strip-height past that
 *  place — i.e. once it is pinned and has settled into its condensed, separated state. The
 *  gain drives opacity of the strip's ground/hairline layer only; the strip's box is the same
 *  height in both states (the condensed figures are the strip's resting content), so CLS is 0.
 *  `stickAt` is the scroll position at which the strip pins (its document offset less the
 *  chrome above it); `stripHeight` is the distance over which the gain completes. */
export function stripGainAt(scrollY, stickAt, stripHeight) {
  if (!(stripHeight > 0)) return scrollY > stickAt ? 1 : 0;
  return Math.min(1, Math.max(0, (scrollY - stickAt) / stripHeight));
}

const revealedOnce = new WeakSet();

/** Arm the once-only reveal on every `[data-reveal]` section in `scope` (§13.6.2). Sections on
 *  the first screen, and every section when motion is reduced or no observer exists, are left
 *  untouched — visible, static, complete. An armed section is hidden by inline style only at
 *  arm time (it is below the fold, so no reader sees the change), then animated in with WAAPI
 *  the first time 15% of it is visible; the inline styles are removed as the animation starts,
 *  so the resting DOM is the server's own. Returns how many sections were armed. */
export function initReveal(scope = document) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const reduced = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasObserver = typeof window.IntersectionObserver === 'function';
  let armed = 0;
  const io = hasObserver && !reduced ? new window.IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      io.unobserve(el);
      revealedOnce.add(el);
      el.setAttribute('data-revealed', '');
      const anim = el.animate(
        [
          { opacity: '0', transform: `translateY(${REVEAL_SPEC.distancePx}px)` },
          { opacity: '1', transform: 'translateY(0px)' },
        ],
        { duration: REVEAL_SPEC.durationMs, easing: REVEAL_SPEC.easing, fill: 'both' },
      );
      el.style.opacity = '';
      el.style.transform = '';
      anim.onfinish = () => anim.cancel();
    }
  }, { threshold: REVEAL_SPEC.threshold }) : null;
  for (const el of scope.querySelectorAll('[data-reveal]')) {
    if (revealedOnce.has(el)) continue;
    const r = el.getBoundingClientRect();
    const inView = r.top < window.innerHeight && r.bottom > 0;
    if (armDecision({ reducedMotion: reduced, hasObserver, inView }) !== 'arm') continue;
    el.style.opacity = '0';
    el.style.transform = `translateY(${REVEAL_SPEC.distancePx}px)`;
    io.observe(el);
    armed++;
  }
  return armed;
}

/** The shared scroll driver (§13.6.3 + §13.6.6 + §13.7): one passive, rAF-throttled listener
 *  feeding the header's `--hdr-gain`, every `[data-sheen]` element's `--sheen-angle` and every
 *  `[data-hero-strip]` element's `--strip-gain` (the persistent strip's condense). It writes
 *  custom properties only — no box ever changes, so CLS stays 0 — and it is the only scroll
 *  listener the motion system needs: the sheen and the strip ride it rather than adding their own.
 *  `cover` is the element whose height the gain is measured across (the page's cover); pass the
 *  header alone and the gain completes over the header's own height. Returns a stop function. */
export function initScrollDriver({ header = null, cover = null, scope = document } = {}) {
  if (typeof window === 'undefined') return () => {};
  const sheens = [...scope.querySelectorAll('[data-sheen]')];
  const strips = [...scope.querySelectorAll('[data-hero-strip]')].map((el) => ({
    el,
    /* Measured once, before any scrolling: the scroll position at which the strip pins is its
       flow offset less the sticky offset it pins at. The strip's box never changes size, so
       the measurement stays true for the page's life. */
    stickAt: el.getBoundingClientRect().top + (window.scrollY || 0)
      - (parseFloat(getComputedStyle(el).top) || 0),
    height: el.getBoundingClientRect().height,
  }));
  if (!header && sheens.length === 0 && strips.length === 0) return () => {};
  /* Under reduced motion the sheen is a static gradient (§13.6.6): its angle is never
     written. The header gain still tracks the scroll — it is the header's state, tied 1:1 to
     the reader's own scroll position, not an animation. */
  const freezeSheen = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let queued = false;
  const apply = () => {
    queued = false;
    const y = window.scrollY || 0;
    if (header) {
      const h = cover ? cover.getBoundingClientRect().height : header.getBoundingClientRect().height;
      header.style.setProperty('--hdr-gain', String(Math.round(gainAt(y, h) * 1000) / 1000));
    }
    if (!freezeSheen) for (const el of sheens) {
      const h = el.getBoundingClientRect().height;
      el.style.setProperty('--sheen-angle', `${sheenAngleAt(y, h)}deg`);
    }
    for (const s of strips) {
      s.el.style.setProperty('--strip-gain', String(Math.round(stripGainAt(y, s.stickAt, s.height) * 1000) / 1000));
    }
  };
  const onScroll = () => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(apply);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  apply();
  return () => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
  };
}

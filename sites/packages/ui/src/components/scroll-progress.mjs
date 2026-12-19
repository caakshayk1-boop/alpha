/** Progress in the finite vertical scroll range, not percent of the whole page. */
export function readingProgress(top, height, viewport) {
  if (![top, height, viewport].every(Number.isFinite) || viewport <= 0) return { percent: 0, visible: false };
  const range = height - viewport;
  if (range <= 1 || top <= 1) return { percent: 0, visible: false };
  return { percent: top >= range - 1 ? 100 : Math.min(99, Math.round(100 * top / range)), visible: true };
}

/** A fixed control cannot keep focus when it disappears at the top of the page. */
function focusStart(doc) {
  const heading = doc.querySelector('main h1') ?? doc.querySelector('main');
  if (!heading) return;
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
}

export function connectScrollProgress(button, view = window, doc = document) {
  if (!button) return;
  const scroller = () => {
    const stage = doc.querySelector?.('.app > .stage');
    return stage && stage.scrollHeight > stage.clientHeight ? stage : null;
  };
  const value = button.querySelector('[data-scroll-progress-value]');
  const description = button.querySelector('[data-scroll-progress-description]');
  const meter = button.querySelector('[data-scroll-progress-meter]');
  if (!value || !description || !meter) return;
  let framePending = false;
  let shownPercent = -1;
  function render() {
    framePending = false;
    const root = scroller() ?? doc.scrollingElement ?? doc.documentElement;
    const { percent, visible } = readingProgress(root.scrollTop, root.scrollHeight, root.clientHeight);
    if (percent !== shownPercent) {
      shownPercent = percent;
      value.textContent = percent + '%';
      description.textContent = percent + '% of the page scrolled';
      meter.setAttribute('stroke-dasharray', percent + ' 100');
      // The visible text of this button is the percentage; its accessible name must contain that
      // text or axe's label-content-name-mismatch fires on every page once the control appears
      // (w35 audit). The name therefore carries the same percentage, updated in the same frame.
      button.setAttribute?.('aria-label', 'Back to top · ' + percent + '% scrolled');
    }
    if (button.hidden === visible) {
      if (!visible && doc.activeElement === button) focusStart(doc);
      button.hidden = !visible;
    }
  }
  function schedule() {
    if (framePending) return;
    framePending = true;
    view.requestAnimationFrame(render);
  }
  button.addEventListener('click', () => {
    focusStart(doc);
    (scroller() ?? view).scrollTo({ top: 0, behavior: view.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
  view.addEventListener('scroll', schedule, { passive: true, capture: true });
  doc.addEventListener?.('astro:page-load', schedule);
  view.addEventListener('resize', schedule, { passive: true });
  view.addEventListener('pageshow', schedule);
  view.addEventListener('load', schedule, { once: true });
  if (typeof view.ResizeObserver === 'function') {
    const changes = new view.ResizeObserver(schedule);
    // The stage's own box never changes size when its content grows, so its children are watched too (19 Dec 2026).
    const stage = doc.querySelector?.('.app > .stage');
    for (const region of new Set([stage, ...Array.from(stage?.children ?? []), doc.documentElement, doc.body, doc.querySelector('main')])) {
      if (region) changes.observe(region);
    }
  }
  // Content that grows inside the stage (Show more, an opened panel) changes the scroll range without resizing any box the
  // observer above watches on every page (Alpha's main, for one), so changes inside the stage also ask for a fresh reading.
  const stageBox = doc.querySelector?.('.app > .stage');
  if (stageBox && typeof view.MutationObserver === 'function') {
    new view.MutationObserver(schedule).observe(stageBox, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'open'] });
  }
  doc.fonts?.ready.then(schedule);
  schedule();
}

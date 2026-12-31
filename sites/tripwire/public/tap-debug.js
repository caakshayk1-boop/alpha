// Review copy only (31 Dec 2026): a readout of what a tap reaches on the owner's iPhone, to find why home rows do not open.
// It runs only on a preview host or with ?tapdebug, shows nothing elsewhere, and never changes what a tap does.
(() => {
  if (!/preview/.test(location.hostname) && !/tapdebug/.test(location.search)) return;
  const box = document.createElement('pre');
  box.setAttribute('style', 'position:fixed;left:6px;right:6px;top:calc(env(safe-area-inset-top) + 64px);z-index:2147483647;margin:0;padding:6px 8px;font:10px/1.35 ui-monospace,Menlo,monospace;color:#0f0;background:rgba(0,0,0,.82);border:1px solid #0f0;border-radius:6px;pointer-events:none;white-space:pre-wrap;max-height:42vh;overflow:hidden');
  const log = [], errs = [], counts = {};
  const name = (el) => { if (!el || !el.tagName) return String(el); let s = el.tagName.toLowerCase(); if (el.id) s += '#' + el.id; if (el.classList && el.classList.length) s += '.' + [...el.classList].slice(0, 2).join('.'); return s; };
  const path = (el) => { const out = []; for (let n = el, i = 0; n && n.tagName && i < 4; n = n.parentElement, i++) out.push(name(n)); return out.join(' < '); };
  let last = null;
  const draw = () => {
    const w = document.querySelector('.sheet-wrap'), s = document.querySelector('.sheet');
    const isl = [...document.querySelectorAll('astro-island')];
    const hit = last ? document.elementFromPoint(last.x, last.y) : null;
    box.textContent = [
      'TAP DEBUG · ' + navigator.userAgent.replace(/.*(iPhone OS [\d_]+|Android [\d.]+|Chrome\/[\d]+|Version\/[\d.]+).*/, '$1') + ' · ' + innerWidth + 'x' + innerHeight,
      'islands ' + isl.length + ' · hydrated ' + isl.filter((i) => !i.hasAttribute('ssr')).length + ' · hash ' + (location.hash || '-'),
      'events ' + Object.entries(counts).map(([k, v]) => k + ' ' + v).join(' · '),
      'sheet ' + (w ? (w.hasAttribute('data-open') ? 'open' : 'closing') + ' top ' + Math.round(s.getBoundingClientRect().top) + ' pe ' + getComputedStyle(w).pointerEvents : 'none') + ' · locked ' + document.documentElement.classList.contains('hub-locked'),
      'at last touch: ' + (hit ? path(hit) : '-'),
      ...log.slice(-5), ...errs.slice(-4).map((e) => 'ERROR ' + e),
    ].join('\n');
  };
  for (const t of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'click']) {
    addEventListener(t, (e) => {
      counts[t] = (counts[t] || 0) + 1;
      const p = e.changedTouches ? e.changedTouches[0] : e; if (p && typeof p.clientX === 'number') last = { x: p.clientX, y: p.clientY };
      log.push(t + ' → ' + path(e.target) + (e.defaultPrevented ? ' [prevented]' : ''));
      setTimeout(draw, 0); setTimeout(draw, 700);
    }, { capture: true, passive: true });
  }
  addEventListener('error', (e) => { errs.push((e.message || 'error') + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno); draw(); });
  addEventListener('unhandledrejection', (e) => { errs.push('promise: ' + String(e.reason && (e.reason.message || e.reason)).slice(0, 140)); draw(); });
  const go = () => { document.body.append(box); draw(); setInterval(draw, 1500); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', go) : go();
})();

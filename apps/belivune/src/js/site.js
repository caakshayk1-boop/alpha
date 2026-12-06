/* Belivune v12 · landing interactions: scroll reveals, nav state, card tilt, phone parallax. */
(function () {
  'use strict';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = [...document.querySelectorAll('.r')];
  if (reduce || !('IntersectionObserver' in window)) items.forEach(el => el.classList.add('in'));
  else {
    const groups = new Map();
    items.forEach(el => { const p = el.parentElement; const n = groups.get(p) || 0; el.style.setProperty('--i', n); groups.set(p, n + 1); });
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => io.observe(el));
  }
  const nav = document.getElementById('nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 10), { passive: true });
  if (reduce) return;
  document.addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('[data-tilt]'); if (!c || e.pointerType !== 'mouse') return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.setProperty('--rx', (-y * 5) + 'deg'); c.style.setProperty('--ry', (x * 7) + 'deg');
  }, { passive: true });
  document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('[data-tilt]'); if (c) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); } });
  const phone = document.getElementById('phone');
  addEventListener('scroll', () => { if (phone) phone.style.translate = `0 ${Math.min(60, scrollY * 0.08)}px`; }, { passive: true });
})();

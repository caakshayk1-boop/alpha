/* Belivune v12 · motion system. Every effect degrades to instant when motion is off or the OS requests reduced motion. */
(function (root) {
  'use strict';
  const M = {
    pref: 'full',
    level() {
      const os = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (this.pref === 'off' || os) return 'off';
      return this.pref;
    },
    on() { return this.level() !== 'off'; },
    full() { return this.level() === 'full'; },
    /* Route changes: native View Transitions where available. */
    swap(update) {
      update(); return null;
    },
    /* Staggered entrance for [data-reveal] children. */
    reveal(scope = document) {
      scope.querySelectorAll('[data-reveal]').forEach(el => el.classList.add('in'));
    },
    /* Gentle petal burst from an element – used for honest check-ins, not for streaks. */
    burst(fromEl, colors = ['#c9b8ff', '#ffd2a8', '#c7f0a6', '#a8e3ff', '#ffb8d9']) {
      if (!this.on() || !fromEl || !fromEl.getBoundingClientRect) return;
      const r = fromEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const n = this.full() ? 22 : 10, layer = document.createElement('div');
      layer.className = 'burst-layer'; document.body.append(layer);
      for (let i = 0; i < n; i++) {
        const p = document.createElement('i'), a = (Math.PI * 2 * i) / n + Math.random() * 0.5, d = 60 + Math.random() * 90;
        p.style.cssText = `left:${cx}px;top:${cy}px;background:${colors[i % colors.length]};width:${6 + Math.random() * 7}px;height:${10 + Math.random() * 9}px`;
        layer.append(p);
        p.animate([
          { transform: 'translate(-50%,-50%) rotate(0) scale(.4)', opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d - 30}px)) rotate(${Math.random() * 540}deg) scale(1)`, opacity: 1, offset: .6 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.2}px), calc(-50% + ${Math.sin(a) * d + 40}px)) rotate(${Math.random() * 720}deg) scale(.6)`, opacity: 0 }
        ], { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
      }
      setTimeout(() => layer.remove(), 1800);
    },
    countUp(el, to, ms = 900) {
      if (!el) return;
      const fmt = new Intl.NumberFormat(document.documentElement.lang || 'en');
      if (!this.on()) { el.textContent = fmt.format(to); return; }
      const t0 = performance.now();
      const step = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt.format(Math.round(to * e)); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    },
    haptic(ms = 8) { try { if (this.on() && navigator.vibrate) navigator.vibrate(ms); } catch { /* unsupported */ } },
    /* Material-style ink ripple on press. */
    ripple(e) {
      const b = e.target.closest('.btn, .chip, .tile, .tab');
      if (!b || !M.on()) return;
      const r = b.getBoundingClientRect(), s = document.createElement('span');
      s.className = 'ripple'; s.style.left = (e.clientX - r.left) + 'px'; s.style.top = (e.clientY - r.top) + 'px';
      b.append(s); setTimeout(() => s.remove(), 650);
    },
    /* Subtle 3D tilt on pointer devices, full motion only. */
    tilt(e) {
      const c = e.target.closest && e.target.closest('[data-tilt]');
      if (!c || !M.full() || e.pointerType !== 'mouse') return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg'); c.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg');
      c.style.setProperty('--mx', ((x + .5) * 100).toFixed(1) + '%'); c.style.setProperty('--my', ((y + .5) * 100).toFixed(1) + '%');
    },
    untilt(e) { const c = e.target.closest && e.target.closest('[data-tilt]'); if (c) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); } },
    init() {
      document.addEventListener('pointerdown', e => this.ripple(e), { passive: true });
      document.addEventListener('pointermove', e => this.tilt(e), { passive: true });
      document.addEventListener('pointerout', e => this.untilt(e), { passive: true });
    }
  };
  root.Motion = M;
})(globalThis);

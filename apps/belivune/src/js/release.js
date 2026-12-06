/* Release UX: local data status, a daily path, and explicit offline updates. */
(() => {
  'use strict';
  const { t, esc } = BV;
  let offlineReady = location.protocol === 'capacitor:';
  BV.dailyPath = () => {
    const s = BV.state, day = Store.dayKey();
    const done = [!!s.moods[day], s.becoming.evidence.some(e => e.day === day), s.entries.some(e => Store.dayKey(new Date(e.at)) === day)];
    return `<section class="daily-path" aria-label="${t('release.path')}"><div class="spread"><div><h2 class="h-m">${t('release.path')}</h2><p class="small muted">${t('release.pathSub')}</p></div><span class="path-flower" aria-hidden="true">✳</span></div><div class="path-actions">${['mood','step','journal'].map((key, i) => `<button class="path-action" data-act="dailyPath" data-part="${key}" ${done[i] ? `aria-label="${t('release.'+key)} · ${t('release.complete')}"` : ''}><span class="path-number ${done[i] ? 'is-done' : ''}" aria-hidden="true">${done[i] ? '✓' : '0'+(i+1)}</span><span>${t('release.'+key)}</span><span aria-hidden="true">↗</span></button>`).join('')}</div></section>`;
  };
  BV.actions.dailyPath = el => {
    if (el.dataset.part === 'journal') return BV.go('journal', { focus: true });
    const target = document.querySelector(el.dataset.part === 'mood' ? '.moods button' : '.focus-card button');
    target?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    target?.focus({ preventScroll: true });
  };
  BV.backupStatus = () => `<p class="backup-status small"><b>${t('release.backup')}</b><br>${BV.state.settings.lastBackup ? esc(t('release.exported', { date: new Intl.DateTimeFormat(I18N.lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(BV.state.settings.lastBackup)) })) : t('release.never')}</p>`;
  function status() {
    let el = document.getElementById('deviceStatus');
    if (!el) { el = document.createElement('div'); el.id = 'deviceStatus'; el.className = 'device-status'; el.setAttribute('role', 'status'); document.querySelector('.topbar').after(el); }
    el.textContent = `${t('release.local')} · ${t(offlineReady ? 'release.offline' : 'release.preparing')}`;
  }
  document.addEventListener('visibilitychange', () => { document.documentElement.dataset.hidden = String(document.hidden); });
  document.addEventListener('DOMContentLoaded', async () => {
    status();
    new MutationObserver(status).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
      const offer = () => { if (reg.waiting) BV.toast(t('update'), { label: t('reload'), run: () => { reloading = true; reg.waiting?.postMessage({ type: 'ACTIVATE' }); } }); };
      offer();
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => { if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(); });
      });
      await navigator.serviceWorker.ready; offlineReady = true; status();
    } catch { const el = document.getElementById('deviceStatus'); if (el) el.textContent = t('release.local'); }
  });
})();

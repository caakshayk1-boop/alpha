/* A same-origin external script runs in the head before paint; no CSP exception, analytics or server. */
(() => {
  const root = document.documentElement;
  const key = 'askakshay:terminal:v1';
  function remembered() {
    try { return localStorage.getItem(key) === 'terminal' ? 'terminal' : 'light'; }
    catch { return null; }
  }
  let mode = remembered() ?? 'light';
  let toggle;
  function render() {
    if (mode === 'terminal') root.dataset.theme = 'terminal';
    else delete root.dataset.theme;
    const chrome = document.querySelector('meta[name="theme-color"]');
    chrome?.setAttribute('content', mode === 'terminal' ? '#0B1220' : '#F6F7F9');
    toggle?.setAttribute('aria-pressed', String(mode === 'terminal'));
  }
  render();
  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.querySelector('[data-terminal-toggle]');
    if (!toggle) return;
    toggle.addEventListener('click', () => {
      mode = mode === 'terminal' ? 'light' : 'terminal';
      try { localStorage.setItem(key, mode); } catch { /* no storage: keep this page usable */ }
      render();
    });
    render();
    toggle.hidden = false;
  }, { once: true });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) { mode = remembered() ?? mode; render(); }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) { mode = remembered() ?? mode; render(); }
  });
})();

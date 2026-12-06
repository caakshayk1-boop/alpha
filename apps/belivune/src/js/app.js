/* Belivune v12 · core app: state, router, Today, Journal, Me, Settings, sheets, breathing, onboarding. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = (k, v) => I18N.t(k, v);
  const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const B = Becoming, G = Growth;
  const VERSION = '13.1.0';
  const BV = window.BV = { $, $$, esc, t, icon, pages: {}, actions: {}, VERSION };
  let storage; try { storage = window.localStorage; } catch { storage = { getItem() { return null; }, setItem() { throw Error('Storage unavailable'); }, removeItem() { throw Error('Storage unavailable'); } }; }
  let savedRaw = storage.getItem(Store.KEY);
  function saveState() {
    if (storage.getItem(Store.KEY) !== savedRaw) { toast(t('release.conflict'), { label: t('reload'), run: () => location.reload() }); return false; }
    if (loadInfo?.issue) { toast(t('release.recovery')); return false; }
    if (!Store.save(storage, state)) return false;
    savedRaw = storage.getItem(Store.KEY); return true;
  }
  let state, loadInfo, route = 'today', lastDay = Store.dayKey();

  /* ---------- state ---------- */
  function persist() { const ok = saveState(); if (!ok) toast('Storage is unavailable. Changes stay in this tab — export a backup.'); return ok; }
  /* Transactional update: rolls back the in-memory state if the browser refuses to save. */
  function commit(mutate) {
    const snap = JSON.stringify(state);
    mutate(state);
    if (saveState()) return true;
    state = Store.clean(JSON.parse(snap)); BV.state = state;
    toast(t('release.saveFailed'));
    return false;
  }
  BV.commit = commit; BV.persist = persist;
  const today = () => Store.dayKey();
  BV.today = today;
  function currentPromise() {
    const b = state.becoming; if (!b.goal) return null;
    return b.promises[today() + ':' + b.goal] || { goal: b.goal, day: today(), action: B.suggestion(b.goal, today()), before: null };
  }
  const todaysEvidence = () => state.becoming.evidence.find(e => e.day === today() && e.goal === state.becoming.goal);
  BV.currentPromise = currentPromise;

  /* ---------- settings ---------- */
  const darkMQ = matchMedia('(prefers-color-scheme: dark)');
  function applySettings() {
    const s = state.settings, d = document.documentElement;
    I18N.set(s.lang || 'en');
    d.lang = I18N.lang; d.dir = I18N.dir;
    const dark = s.theme === 'dark' || (s.theme === 'system' && darkMQ.matches);
    d.dataset.theme = dark ? 'dark' : 'light';
    d.dataset.motion = s.motion; Motion.pref = s.motion;
    d.style.setProperty('--scale', s.textScale);
    $('#themeBtn').innerHTML = icon(dark ? 'sun' : 'moon');
    $('#themeBtn').setAttribute('aria-label', dark ? t('theme.light') : t('theme.dark'));
    $('#settingsBtn').setAttribute('aria-label', t('settings.title'));
    renderNav();
  }
  darkMQ.addEventListener?.('change', () => state.settings.theme === 'system' && applySettings());

  /* ---------- toasts & sheets ---------- */
  function toast(msg, action) {
    const host = $('#toasts'), el = document.createElement('div');
    el.className = 'toast'; el.innerHTML = `<span>${esc(msg)}</span>`;
    if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { action.run(); dismiss(); }; el.append(b); }
    host.append(el);
    const dismiss = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
    setTimeout(dismiss, action ? 6000 : 3400);
  }
  BV.toast = toast;
  function sheet(html, mount) {
    const d = document.createElement('dialog');
    d.className = 'sheet';
    d.innerHTML = `<div class="sheet-inner"><div class="grabber" aria-hidden="true"></div>${html}</div>`;
    document.body.append(d);
    const close = () => { if (!d.open) return; d.classList.add('closing'); setTimeout(() => { d.close(); d.remove(); }, Motion.on() ? 230 : 0); };
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    d.addEventListener('click', e => { if (e.target === d) close(); if (e.target.closest('[data-close]')) close(); });
    const heading = d.querySelector('h2'); if (heading) { heading.id = 'sheet-' + Store.uid(); d.setAttribute('aria-labelledby', heading.id); }
    d.showModal();
    mount && mount(d, close);
    setTimeout(() => { const f = d.querySelector('[autofocus],input,textarea,select'); f && f.focus({ preventScroll: true }); }, 60);
    return { el: d, close };
  }
  BV.sheet = sheet;
  function download(name, text, type = 'application/json') {
    const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  BV.download = download;
  BV.exportData = () => loadInfo?.issue && savedRaw ? savedRaw : Store.backup(state);

  /* ---------- navigation ---------- */
  const TABS = [['today', 'home', 'nav.today'], ['explore', 'compass', 'nav.explore'], ['journal', 'book', 'nav.journal'], ['me', 'user', 'nav.me']];
  const PARENT = { chart: 'explore', numbers: 'explore', tarot: 'explore', journeys: 'explore', purpose: 'explore', settings: 'me', plans: 'me', included: 'me', privacy: 'me', terms: 'me', help: 'me', contact: 'me' };
  function renderNav() {
    const btns = TABS.map(([id, ic, k]) => `<button class="tab" data-go="${id}">${icon(ic)}<span>${t(k)}</span></button>`).join('');
    $('#tabbar').innerHTML = '<span class="pill" aria-hidden="true"></span>' + btns;
    $('#deskNav').innerHTML = '<span class="pill" aria-hidden="true"></span>' + TABS.map(([id, , k]) => `<button data-go="${id}">${t(k)}</button>`).join('');
    markNav();
  }
  function markNav() {
    const active = PARENT[route] || route;
    for (const host of [$('#tabbar'), $('#deskNav')]) {
      let on = null;
      $$('[data-go]', host).forEach(b => { const a = b.dataset.go === active; if (a) { b.setAttribute('aria-current', 'page'); on = b; } else b.removeAttribute('aria-current'); });
      const pill = $('.pill', host);
      if (pill && on) {
        const rtl = I18N.dir === 'rtl', hr = host.getBoundingClientRect(), br = on.getBoundingClientRect();
        pill.style.width = br.width + 'px';
        pill.style.insetInlineStart = (rtl ? hr.right - br.right : br.left - hr.left) + 'px';
        pill.style.opacity = 1;
      } else if (pill) pill.style.opacity = 0;
    }
  }
  function go(r, opts = {}) {
    r = ({ begin: 'today', numerology: 'numbers', plans: 'included' })[r] || r;
    if (!BV.pages[r]) r = 'notfound';
    if (location.hash !== '#' + r) history.pushState(null, '', '#' + r);
    render(r, opts);
  }
  BV.go = go;
  function render(r, opts = {}) {
    r = ({ begin: 'today', numerology: 'numbers', plans: 'included' })[r] || r;
    if (!BV.pages[r]) r = 'notfound';
    BV.stopMoment?.();
    const prev = route; route = r;
    const doIt = () => {
      const main = $('#main');
      const still = prev === r;
      main.innerHTML = `<section class="page${still ? ' still' : ''}" data-route="${r}">${I18N.lang !== 'en' ? `<p class="banner small">${t('lang.note')}</p>` : ''}${BV.pages[r]()}</section>`;
      if (still) $$('[data-reveal]', main).forEach(el => el.classList.add('in', 'now'));
      BV.pages[r].mount && BV.pages[r].mount(main, opts);
      markNav();
      Motion.reveal(main);
      if (prev !== r && !opts.keepScroll) { window.scrollTo({ top: 0, behavior: 'instant' }); if (!opts.prompt && !opts.focus) main.focus({ preventScroll: true }); }
      document.title = 'Belivune — ' + (document.querySelector('#main h1')?.textContent || 'Today');
      document.querySelector('meta[name=description]')?.setAttribute('content', document.querySelector('#main .lead')?.textContent || 'Your private Belivune reflection space.');
    };
    if (prev !== r) Motion.swap(doIt); else doIt();
  }
  BV.refresh = (opts = {}) => render(route, { keepScroll: true, ...opts });
  window.addEventListener('popstate', () => render(location.hash.slice(1) || 'today'));
  window.addEventListener('resize', () => markNav());
  window.addEventListener('scroll', () => $('#topbar').classList.toggle('scrolled', scrollY > 8), { passive: true });

  /* Delegated actions: data-go for routes, data-act for everything else. */
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (g && !g.closest('dialog')) { e.preventDefault(); Motion.haptic(); go(g.dataset.go); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const fn = BV.actions[a.dataset.act]; if (fn) { e.preventDefault(); fn(a, e); }
  });

  /* ---------- shared bits ---------- */
  function moonInfo(now = new Date()) {
    let angle = 0, moonSign = null, sunSign = null;
    try {
      angle = Astronomy.MoonPhase(now);
      moonSign = BelivuneAstro.signs[Math.floor(BelivuneAstro.longitude('Moon', now) / 30)];
      sunSign = BelivuneAstro.signs[Math.floor(BelivuneAstro.longitude('Sun', now) / 30)];
    } catch { /* engine unavailable */ }
    const lit = Math.round((1 - Math.cos(angle * Math.PI / 180)) / 2 * 100);
    const phase = Math.floor(((angle + 22.5) % 360) / 45);
    return { angle, lit, phase, moonSign, sunSign };
  }
  BV.moonInfo = moonInfo;
  /* Moon disc with a calculated terminator (northern-hemisphere orientation). */
  function moonSVG(angle, size = 92) {
    const r = 40, cx = 50, cy = 50, k = Math.abs(Math.cos(angle * Math.PI / 180)), rx = (r * k).toFixed(2);
    const waxing = angle < 180, gib = waxing ? angle > 90 : angle < 270;
    const first = waxing ? 1 : 0, second = waxing ? (gib ? 1 : 0) : (gib ? 0 : 1);
    const lit = `M${cx} ${cy - r} A${r} ${r} 0 0 ${first} ${cx} ${cy + r} A${rx} ${r} 0 0 ${second} ${cx} ${cy - r}Z`;
    return `<svg class="moon" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Moon phase"><defs><radialGradient id="mg" cx="40%" cy="35%"><stop offset="0" stop-color="#fffdf1"/><stop offset="1" stop-color="#f1dfae"/></radialGradient></defs><circle cx="50" cy="50" r="40" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.25)"/><path d="${lit}" fill="url(#mg)"/></svg>`;
  }
  BV.moonSVG = moonSVG;
  const stars = n => `<div class="stars" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${(i * 53) % 100}%;animation-delay:${(i % 7) * .6}s"></i>`).join('')}</div>`;
  BV.stars = stars;
  function greeting() {
    const h = new Date().getHours();
    return t(h < 5 ? 'greet.night' : h < 12 ? 'greet.morning' : h < 17 ? 'greet.afternoon' : h < 22 ? 'greet.evening' : 'greet.night');
  }
  const fmtDate = (d, o) => new Intl.DateTimeFormat(I18N.lang, o).format(d);
  BV.fmtDate = fmtDate;

  /* Turn any insight into today's editable promise. */
  function useAction(text, source) {
    const goal = state.becoming.goal || 'values', day = today();
    if (state.becoming.evidence.some(x => x.goal === goal && x.day === day)) { toast('You already checked in today. Try this tomorrow, or save it in your journal.'); return; }
    sheet(`<div class="sheet-head"><div><p class="eyebrow">${esc(source || t('insp.use'))}</p><h2 class="h-m">${t('step.edit')}</h2></div><button class="icon-btn" data-close aria-label="${t('close')}">${icon('x')}</button></div>
      <label class="field"><span>${t('step.label')}</span><textarea class="input" id="ua" maxlength="240">${esc(text)}</textarea></label>
      <div class="row" style="margin-top:14px"><button class="btn primary" id="uaSave">${t('save')}</button><button class="btn soft" data-close>${t('cancel')}</button></div>`,
      (d, close) => {
        $('#uaSave', d).onclick = () => {
          const v = $('#ua', d).value.trim(); if (!v) return;
          if (commit(s => { s.becoming.goal = goal; if (!s.becoming.sign) s.becoming.sign = B.goals[goal].sign; s.becoming.promises[day + ':' + goal] = { goal, day, action: v.slice(0, 240), before: null }; })) {
            close(); toast(t('step.label') + ' ✓'); go('today');
          }
        };
      });
  }
  BV.useAction = useAction;

  /* ---------- TODAY ---------- */
  const MOODS = ['😞', '😕', '😐', '🙂', '😊'];
  const MOUTH = ['M8 17q4-4 8 0', 'M8 16.5q4-2 8 0', 'M8 16h8', 'M8 15q4 3 8 0', 'M7.5 14q4.5 5 9 0'];
  const face = i => `<svg class="mface" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle class="eye" cx="9" cy="10" r="1.1"/><circle class="eye" cx="15" cy="10" r="1.1"/><path d="${MOUTH[i]}"/></svg>`;
  BV.face = face;
  BV.pages.today = () => {
    const now = new Date(), m = moonInfo(now), name = state.profile.name;
    const b = state.becoming, g = B.goals[b.goal], ev = todaysEvidence(), p = currentPromise();
    const mood = state.moods[today()];
    let num = '';
    if (state.settings.numberOnToday) {
      if (state.numerology.birth) {
        try { const r = BelivuneNumbers.calculate(state.numerology.birth, today()), c = BelivuneNumbers.content[r.day.value];
          num = `<article class="card numday" data-reveal data-tilt><div class="big">${r.day.value}</div><div style="flex:1"><p class="eyebrow">${t('num.day')}</p><h3 class="h-m" style="margin:4px 0">${esc(c.title)}</h3><p class="small muted">${esc(c.action)}</p></div><button class="btn sm soft" data-act="useNum">${t('insp.use')}</button></article>`;
        } catch { num = ''; }
      } else num = `<button class="card tile" data-reveal data-go="numbers" style="width:100%;flex-direction:row;align-items:center"><span class="ico tint-lav">✦</span><b>${t('num.set')}</b></button>`;
    }
    const ed = Inspiration.edition(now), mo = Inspiration.moments[ed.moment];
    const tc = state.growth.tarot && state.growth.tarot.day === today() ? G.deck[state.growth.tarot.index] : null;
    const focus = g ? `
      <article class="card focus-card" data-reveal>
        <div class="spread"><p class="eyebrow">${t('focus.label')}</p><button class="link small" data-act="changeFocus">${t('focus.choose')}</button></div>
        <h2 class="h-l">${esc(g.title)}</h2>
        <div class="step"><p class="eyebrow">${t('step.label')}</p><h3 style="margin-top:6px">${esc(ev ? ev.action : p.action)}</h3>
          ${ev ? '' : `<div class="row" style="margin-top:8px"><button class="link small" data-act="editStep">${t('step.edit')}</button><button class="link small" data-act="smaller">${t('step.smaller')}</button></div>`}
        </div>
        ${ev ? `<div class="done-note">✓ ${t('check.view')} · ${t('check.' + (ev.outcome === 'skipped' ? 'skip' : ev.outcome))}</div>
          ${ev.helpful === 'unsure' && ev.outcome !== 'skipped' ? `<p class="small muted" style="margin-top:12px">${t('check.helped')}</p><div class="checkins"><button class="chip" data-act="helped" data-v="yes">${t('yes')}</button><button class="chip" data-act="helped" data-v="no">${t('no')}</button></div>` : ''}`
        : `<p class="small muted">${t('check.q')}</p><div class="checkins"><button class="chip" data-act="check" data-v="done">✓ ${t('check.done')}</button><button class="chip" data-act="check" data-v="tried">◐ ${t('check.tried')}</button><button class="chip" data-act="check" data-v="skipped">○ ${t('check.skip')}</button></div>`}
      </article>` : `
      <article class="card focus-card tint-lav" data-reveal>
        <p class="eyebrow">${t('focus.label')}</p><h2 class="h-l" style="margin:6px 0">${t('focus.choose')}</h2><p class="muted small">${t('focus.chooseSub')}</p>
        <div class="focus-grid">${Object.entries(B.goals).map(([k, v]) => `<button data-act="setFocus" data-v="${k}"><b>${esc(v.title)}</b><small>${esc(v.sign)}</small></button>`).join('')}</div>
      </article>`;
    return `
      <div class="greet" data-reveal><p class="eyebrow">${esc(fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
        <h1 class="h-xl">${esc(greeting())}${name ? ', <span class="serif">' + esc(name) + '</span>' : ''}</h1>
        <p class="lead">${state.profile.anchor ? '“' + esc(state.profile.anchor) + '”' : t('today.sub')}</p></div>
      <article class="card ink-card sky masthead" data-reveal data-tilt>${stars(18)}${moonSVG(m.angle)}
        <div><p class="eyebrow">${t('today.sky')}</p><h2 class="h-m" style="margin-top:4px">${t('phase.' + m.phase)}</h2>
        <div class="facts"><span class="pill">${t('today.lit', { n: m.lit })}</span>${m.moonSign ? `<span class="pill">☾ ${t('today.moonIn', { sign: m.moonSign })}</span><span class="pill">☉ ${t('today.sunIn', { sign: m.sunSign })}</span>` : ''}</div></div>
        </article>
      ${BV.momentView ? BV.momentView() : ''}
      ${BV.dailyPath ? BV.dailyPath() : ''}
      
      <div class="today-cols section"><div class="stack">
        ${focus}

        </div><div class="stack">
        <article class="card" data-reveal><p class="eyebrow">${t('mood.q')}</p>
          <div class="moods">${MOODS.map((e, i) => `<button data-act="mood" data-v="${i + 1}" data-m="${i}" aria-pressed="${mood === i + 1}" aria-label="${t('mood.' + (i+1))}">${face(i)}<span class="mood-label">${t('mood.' + (i+1))}</span></button>`).join('')}</div></article>
        <div class="quick" data-reveal>
          <button class="tile" data-act="breathe"><span class="ico tint-sky">◎</span><b>${t('quick.breathe')}</b><small>${t('quick.min')}</small></button>
          <button class="tile" data-go="tarot"><span class="ico tint-peach">✧</span><b>${tc ? esc(tc[0]) : t('quick.card')}</b><small>${tc ? t('tarot.yours') : '22'}</small></button>
          <button class="tile" data-go="journal"><span class="ico tint-lime">✎</span><b>${t('quick.write')}</b><small>${state.entries.length || ''}</small></button>
        </div>
        ${num}
        <article class="card insp tint-rose" data-reveal data-tilt><div class="spread"><p class="eyebrow">${t('insp.title')} · ${esc(mo.theme)}</p><span aria-hidden="true">✧</span></div>
          <h3>${esc(mo.title)}</h3>
          <details class="reveal"><summary>${t('insp.reveal')} <span class="plus">+</span></summary><div class="body"><p class="muted">${esc(mo.detail)}</p><p style="margin:10px 0;font-weight:600">${esc(mo.action)}</p><button class="btn sm primary" data-act="useInsp">${t('insp.use')}</button></div></details>
        </article>
      </div></div>
      <footer class="footer"><span>belivune</span><a href="#privacy" data-go="privacy">${t('settings.privacy')}</a><a href="#help" data-go="help">${t('launch.help')}</a><a href="#terms" data-go="terms">${t('launch.terms')}</a><span>${t('launch.updated')} 19 Nov 2026</span></footer>`;
  };
  Object.assign(BV.actions, {
    setFocus(el) { const k = el.dataset.v; if (commit(s => { s.becoming.goal = k; s.becoming.sign = B.goals[k].sign; })) { Motion.burst(el); BV.refresh(); } },
    changeFocus() {
      sheet(`<div class="sheet-head"><h2 class="h-m">${t('focus.choose')}</h2><button class="icon-btn" data-close aria-label="${t('close')}">${icon('x')}</button></div><p class="muted small">${t('focus.chooseSub')}</p>
        <div class="focus-grid">${Object.entries(B.goals).map(([k, v]) => `<button data-v="${k}" aria-pressed="${state.becoming.goal === k}"><b>${esc(v.title)}</b><small>${esc(v.sign)}</small></button>`).join('')}</div>`,
        (d, close) => $$('[data-v]', d).forEach(b => b.onclick = () => { if (commit(s => { s.becoming.goal = b.dataset.v; s.becoming.sign = B.goals[b.dataset.v].sign; })) { close(); BV.refresh(); } }));
    },
    editStep() { const p = currentPromise(); useAction(p.action, B.goals[p.goal].title); },
    smaller() { const p = currentPromise(); useAction('Spend one minute preparing: ' + p.action.charAt(0).toLowerCase() + p.action.slice(1), B.goals[p.goal].title); },
    check(el) {
      const p = currentPromise(), v = el.dataset.v;
      if (todaysEvidence()) return;
      const entry = { id: Store.uid(), goal: p.goal, day: p.day, action: p.action, sign: state.becoming.sign, note: '', outcome: v, before: p.before, after: null, helpful: 'unsure' };
      if (commit(s => { s.becoming.evidence.push(entry); })) { Motion.haptic(14); if (v !== 'skipped') Motion.burst(el); toast(t('check.saved')); setTimeout(() => BV.refresh(), Motion.on() ? 380 : 0); }
    },
    helped(el) { const ev = todaysEvidence(); if (!ev) return; if (commit(s => { s.becoming.evidence.find(x => x.id === ev.id).helpful = el.dataset.v; })) { if (el.dataset.v === 'yes') Motion.burst(el); BV.refresh(); } },
    mood(el) { const v = Number(el.dataset.v); if (commit(s => { s.moods[today()] = v; })) { $$('.moods button').forEach(b => b.setAttribute('aria-pressed', String(b === el))); Motion.haptic(); toast(t('mood.saved')); } },
    useInsp() { const ed = Inspiration.edition(); useAction(Inspiration.moments[ed.moment].action, t('insp.title')); },
    useNum() { const r = BelivuneNumbers.calculate(state.numerology.birth, today()); useAction(BelivuneNumbers.content[r.day.value].action, t('num.day') + ' ' + r.day.value); },
    breathe() { openBreathe(); }
  });

  /* ---------- BREATHE ---------- */
  const PATTERNS = { box: [4, 4, 4, 4], relax: [4, 7, 8, 0], natural: null };
  function openBreathe() {
    let pattern = 'box', minutes = 1, timer = null, running = false, t0 = 0, elapsed = 0, lastPhase = -1, audio = null, sound = false;
    function tone() { if (!sound || !audio) return; const o=audio.createOscillator(), g=audio.createGain(); o.connect(g); g.connect(audio.destination); o.frequency.value=440; g.gain.setValueAtTime(0,audio.currentTime); g.gain.linearRampToValueAtTime(.035,audio.currentTime+.02); g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.25); o.start(); o.stop(audio.currentTime+.26); }
    const C = 2 * Math.PI * 120;
    const { el: d, close } = sheet(`<div class="sheet-head"><h2 class="h-m">${t('breathe.title')}</h2><button class="icon-btn" data-close aria-label="${t('close')}">${icon('x')}</button></div>
      <div class="stack" style="gap:8px"><div class="seg fill" id="bp"><button data-p="box" aria-pressed="true">Box 4·4·4·4</button><button data-p="relax" aria-pressed="false">4·7·8</button><button data-p="natural" aria-pressed="false">${t('breathe.natural')}</button></div>
      <div class="seg fill" id="bm"><button data-m="1" aria-pressed="true">1′</button><button data-m="3" aria-pressed="false">3′</button><button data-m="5" aria-pressed="false">5′</button></div></div>
      <div class="breathe-stage"><svg class="orb-ring" viewBox="0 0 260 260" aria-hidden="true"><circle cx="130" cy="130" r="120" stroke="var(--line2)"/><circle id="prog" cx="130" cy="130" r="120" stroke="var(--violet)" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 130 130)"/></svg>
        <div class="orb" id="orb"></div><p class="orb-label" id="olab" aria-live="polite">${t('breathe.start')}</p></div>
      <p class="note" style="text-align:center;margin-bottom:12px">Stop any time. If you feel light-headed, return to natural breathing. Not medical advice.</p>
      <p id="bcount" class="small muted" style="text-align:center">1:00</p><button class="btn soft" id="bsound" aria-pressed="false">${t('launch.sound')}</button><button class="btn primary block" id="bgo">${t('breathe.start')}</button>`);
    const orb = $('#orb', d), lab = $('#olab', d), prog = $('#prog', d), btn = $('#bgo', d);
    $('#bsound',d).onclick = async () => { try { if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); await audio.resume(); sound=!sound; $('#bsound',d).setAttribute('aria-pressed',String(sound)); if(sound) tone(); } catch { toast(t('launch.soundUnavailable')); } };
    $$('#bp button', d).forEach(b => b.onclick = () => { if (running) return; pattern = b.dataset.p; $$('#bp button', d).forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    $$('#bm button', d).forEach(b => b.onclick = () => { if (running) return; minutes = +b.dataset.m; elapsed = 0; $('#bcount',d).textContent = minutes + ':00'; $$('#bm button', d).forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    function frame() {
      const total = minutes * 60, now = elapsed + (performance.now() - t0) / 1000;
      const left=Math.max(0,Math.ceil(total-now)); $('#bcount',d).textContent = `${Math.floor(left/60)}:${String(left%60).padStart(2,'0')} · ${t('launch.remaining')}`;
      prog.style.strokeDashoffset = C * (1 - Math.min(1, now / total));
      const pat = PATTERNS[pattern];
      if (pat) {
        const cyc = pat.reduce((a, b) => a + b, 0), x = now % cyc; let acc = 0, ph = 0;
        for (let i = 0; i < 4; i++) { if (x < acc + pat[i]) { ph = i; break; } acc += pat[i]; }
        if (ph !== lastPhase) {
          lastPhase = ph; Motion.haptic(6); tone();
          orb.style.transitionDuration = pat[ph] + 's';
          orb.style.transform = ph === 0 ? 'scale(1)' : ph === 2 ? 'scale(.62)' : orb.style.transform;
          lab.textContent = t(['breathe.in', 'breathe.hold', 'breathe.out', 'breathe.hold'][ph]);
        }
      } else if (lastPhase !== 9) { lastPhase = 9; lab.textContent = t('breathe.natural'); orb.style.transitionDuration = '5s'; orb.style.transform = 'scale(.85)'; }
      if (now >= total) return finish(total);
      timer = requestAnimationFrame(frame);
    }
    function finish(total) {
      cancelAnimationFrame(timer); running = false; orb.style.transform = 'scale(.8)'; lab.textContent = t('breathe.done');
      const id = Store.uid();
      commit(s => s.sessions.push({ id, at: new Date().toISOString(), day: today(), seconds: total, kind: 'breathe:' + pattern, helpful: null }));
      Motion.burst(orb);
      btn.outerHTML = `<p class="small muted" style="text-align:center">${t('check.helped')}</p><div class="checkins"><button class="chip" data-h="1">${t('yes')}</button><button class="chip" data-h="0">${t('no')}</button></div>`;
      $$('[data-h]', d).forEach(b => b.onclick = () => { commit(s => { const x = s.sessions.find(z => z.id === id); if (x) x.helpful = b.dataset.h === '1'; }); close(); toast('✓'); if (route === 'today' || route === 'me') BV.refresh(); });
    }
    btn.onclick = () => {
      if (running) { running = false; cancelAnimationFrame(timer); elapsed += (performance.now() - t0) / 1000; btn.textContent = t('breathe.start'); return; }
      running = true; t0 = performance.now(); lastPhase = -1; btn.textContent = t('breathe.pause'); timer = requestAnimationFrame(frame);
    };
    const pauseHidden = () => { if (document.hidden && running) btn.click(); };
    document.addEventListener('visibilitychange', pauseHidden);
    d.addEventListener('close', () => { cancelAnimationFrame(timer); audio?.close().catch(()=>{}); document.removeEventListener('visibilitychange', pauseHidden); });
  }
  BV.openBreathe = openBreathe;

  /* ---------- JOURNAL ---------- */
  const PROMPTS = ['What felt lighter today?', 'What am I learning to trust?', 'One thing I want to remember…', 'What would I tell a friend in my place?', 'What helped, even a little?'];
  let journalQuery = '', draftTimer = null;
  BV.pages.journal = () => {
    const extra = [];
    if (state.growth.tarot && state.growth.tarot.day === today()) extra.push(G.deck[state.growth.tarot.index][4]);
    const q = journalQuery.toLowerCase(), list = state.entries.slice().reverse().filter(e => !q || e.text.toLowerCase().includes(q));
    let lastMonth = '';
    const items = list.map(e => {
      const d = new Date(e.at), mKey = fmtDate(d, { month: 'long', year: 'numeric' });
      const head = mKey !== lastMonth ? `<p class="eyebrow section">${esc(mKey)}</p>` : ''; lastMonth = mKey;
      return `${head}<article class="entry"><div class="meta"><span>${esc(fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}${e.mood ? ' · ' + face(e.mood - 1) : ''}</span><button class="link small" data-act="delEntry" data-id="${esc(e.id)}" aria-label="Delete">✕</button></div><p>${esc(e.text)}</p></article>`;
    }).join('');
    return `<div class="greet"><p class="eyebrow">${t('nav.journal')}</p><h1 class="h-xl">${t('journal.title')}</h1></div>
      <article class="card composer solid" data-reveal>
        <p class="note">${t('launch.prompts')}</p><div class="prompts" aria-label="${t('journal.prompt')}">${[...extra, ...PROMPTS].map(p => `<button class="chip" data-act="prompt" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div>
        <label class="sr" for="jt">${t('journal.title')}</label>
        <textarea class="input" id="jt" maxlength="4000" placeholder="${t('journal.placeholder')}">${esc(state.draft)}</textarea>
        <div class="spread"><span class="tiny muted" id="jc">${state.draft ? t('journal.draft') : ''}</span><button class="btn primary" data-act="saveEntry">${t('journal.save')}</button></div>
      </article>
      <div class="section"><label class="sr" for="js">${t('journal.search')}</label><input class="input" id="js" type="search" placeholder="${t('journal.search')}" value="${esc(journalQuery)}"></div>
      <button class="btn soft section" data-act="exportText">${t('launch.textExport')}</button><div id="entries">${items || `<p class="muted section" style="text-align:center;padding:30px 0">${t('journal.empty')}</p>`}</div>
      <p class="note section">Stored only in this browser. Not read by any AI or analytics. Export a backup from Settings.</p>`;
  };
  BV.pages.journal.mount = (root, opts) => {
    const ta = $('#jt', root);
    ta.addEventListener('input', () => { const ok = commit(s => { s.draft = ta.value; }); $('#jc').textContent = ok ? t('journal.draft') : t('release.saveFailed'); });
    $('#js', root).addEventListener('input', e => { journalQuery = e.target.value; const pos = e.target.selectionStart; BV.refresh(); const s = $('#js'); s.focus(); s.setSelectionRange(pos, pos); });
    if (opts.prompt) { ta.value = (opts.prompt + '\n') + ta.value; ta.dispatchEvent(new Event('input')); }
    if (opts.focus || opts.prompt) ta.focus();
  };
  Object.assign(BV.actions, {
    prompt(el) { const ta = $('#jt'); ta.value = el.dataset.v + '\n' + ta.value.replace(/^.*\n?/, m => PROMPTS.includes(m.trim()) ? '' : m); ta.focus(); ta.dispatchEvent(new Event('input')); },
    saveEntry(el) {
      const ta = $('#jt'), text = ta.value.trim(); if (!text) { ta.focus(); return; }
      const entry = { id: Store.uid(), at: new Date().toISOString(), text, mood: state.moods[today()] || null };
      clearTimeout(draftTimer);
      if (commit(s => { s.entries.push(entry); s.draft = ''; })) { Motion.burst(el); toast(t('journal.saved')); BV.refresh(); }
    },
    delEntry(el) {
      const id = el.dataset.id, idx = state.entries.findIndex(e => e.id === id); if (idx < 0) return;
      const removed = state.entries[idx];
      if (commit(s => { s.entries.splice(idx, 1); })) { BV.refresh(); toast(t('journal.deleted'), { label: t('undo'), run: () => { commit(s => { s.entries.splice(idx, 0, removed); }); BV.refresh(); } }); }
    }
  });
  BV.journalPrompt = p => go('journal', { prompt: p });

  /* ---------- ME ---------- */
  BV.pages.me = () => {
    const st = Store.stats(state), g = B.goals[state.becoming.goal];
    return `<div class="greet"><p class="eyebrow">${t('nav.me')}</p><h1 class="h-xl">${t('me.title')}</h1><p class="lead">${t('me.noStreak')}</p></div>
      <article class="card solid section" data-reveal><div class="spread"><div><b class="serif" style="font-size:2.6rem" data-count="${st.active}">0</b> <span class="muted small">${t('me.days')}</span></div></div>
        <div class="heat" role="img" aria-label="${st.active} / 28">${st.days.map((d, i) => `<i style="--i:${i}" data-l="${d.level}" class="${i === 27 ? 'today' : ''}" title="${esc(d.key)}"></i>`).join('')}</div></article>
      <div class="stat-grid section">
        ${[[st.checkins, 'me.checkins', 'tint-lav'], [st.minutes, 'me.minutes', 'tint-sky'], [st.entries, 'me.entries', 'tint-lime'], [Object.keys(state.moods).length, 'me.moods', 'tint-peach']].map(([n, k, c]) => `<article class="card stat ${c}" data-reveal><b data-count="${n}">0</b><span>${t(k)}</span></article>`).join('')}
      </div>
      <article class="card section" data-reveal><p class="eyebrow">${t('me.helps')}</p>
        ${st.helped.length ? st.helped.map(e => `<div class="setting"><div><b>${esc(e.action)}</b><p class="tiny muted">${esc(e.day)} · ${esc(B.goals[e.goal].title)}</p></div><button class="btn sm soft" data-act="repeat" data-v="${esc(e.action)}">↻</button></div>`).join('') : `<p class="muted small" style="margin-top:8px">${t('me.helpsEmpty')}</p>`}
      </article>
      ${g ? `<article class="card section tint-lav" data-reveal><p class="eyebrow">${t('focus.label')}</p><h2 class="h-m" style="margin:6px 0">${esc(g.title)}</h2><p class="small muted">${esc(state.becoming.sign)}</p></article>` : ''}
      <div class="grid-3 section">
        <button class="tile" data-go="settings"><span class="ico tint-sky">⚙</span><b>${t('settings.title')}</b></button>
        <button class="tile" data-go="plans"><span class="ico tint-peach">✦</span><b>${t('settings.plans')}</b></button>
        <button class="tile" data-go="privacy"><span class="ico tint-lime">◈</span><b>${t('settings.privacy')}</b></button>
      </div>`;
  };
  BV.pages.me.mount = root => $$('[data-count]', root).forEach(el => Motion.countUp(el, +el.dataset.count));
  BV.actions.repeat = el => useAction(el.dataset.v, t('me.helps'));

  /* ---------- SETTINGS ---------- */
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
  BV.pages.settings = () => {
    const s = state.settings, seg = (name, opts, cur) => `<div class="seg" role="group">${opts.map(([v, k]) => `<button data-act="set" data-k="${name}" data-v="${v}" aria-pressed="${cur === v}">${t(k)}</button>`).join('')}</div>`;
    return `<button class="link" data-go="me">${icon('back')} ${t('back')}</button>
      <div class="greet"><h1 class="h-xl">${t('settings.title')}</h1></div>
      <article class="card solid" data-reveal>
        <div class="setting"><div><b>${icon('globe').replace('<svg', '<svg style="display:inline;width:18px;height:18px;vertical-align:-3px;stroke:currentColor;fill:none"')} ${t('settings.lang')}</b><p class="tiny muted">Interface only · drafted translations, native review pending</p></div>
          <select class="input" style="width:auto" id="langSel" aria-label="${t('settings.lang')}">${Object.entries(I18N.LANGS).map(([k, v]) => `<option value="${k}" ${I18N.lang === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
        <div class="setting"><b>${t('settings.theme')}</b>${seg('theme', [['system', 'theme.system'], ['light', 'theme.light'], ['dark', 'theme.dark']], s.theme)}</div>
        <div class="setting"><div><b>${t('settings.motion')}</b><p class="tiny muted">Device “reduce motion” always wins.</p></div>${seg('motion', [['full', 'motion.full'], ['calm', 'motion.calm'], ['off', 'motion.off']], s.motion)}</div>
        <div class="setting"><b>${t('settings.text')}</b><input type="range" id="scale" min="0.9" max="1.3" step="0.05" value="${s.textScale}" aria-label="${t('settings.text')}" style="accent-color:var(--violet)"></div>
        <div class="setting"><div><b>${t('num.day')}</b><p class="tiny muted">${t('nav.today')}</p></div><button class="switch" role="switch" aria-checked="${s.numberOnToday}" data-act="toggleNum" aria-label="${t('num.day')}"></button></div>
      </article>
      <article class="card solid section" data-reveal>
        <div class="setting"><div><b>${t('settings.reminder')}</b><p class="tiny muted">${t('reminder.sub')}</p></div><button class="switch" role="switch" aria-checked="${s.reminder.on}" data-act="toggleRem" aria-label="${t('settings.reminder')}"></button></div>
        ${s.reminder.on ? `<div class="setting"><span>⏰</span><input class="input" type="time" id="remTime" value="${s.reminder.time}" style="width:auto"></div>` : ''}
      </article>
      <article class="card solid section" data-reveal><p class="eyebrow">${t('settings.profile')}</p>
        <label class="field" style="margin-top:10px"><span>${t('settings.name')}</span><input class="input" id="pName" maxlength="40" value="${esc(state.profile.name)}" autocomplete="nickname"></label>
        <label class="field" style="margin-top:10px"><span>${t('settings.anchor')}</span><input class="input" id="pAnchor" maxlength="160" value="${esc(state.profile.anchor)}"></label>
        <button class="btn primary" style="margin-top:12px" data-act="saveProfile">${t('save')}</button>
      </article>
      ${BV.profilePanel ? BV.profilePanel() : ''}<article class="card solid section" data-reveal><p class="eyebrow">${t('settings.data')}</p>
        <p class="small muted" style="margin:8px 0 12px">Everything lives in this browser. No account, cloud or analytics. Backups are plain JSON you own. v11 exports can be restored too.</p>
        ${BV.backupStatus ? BV.backupStatus() : ''}<div class="row"><button class="btn soft" data-act="export">${icon('download').replace('<svg', '<svg style="width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.8"')} ${t('data.export')}</button>
        <label class="btn soft" style="cursor:pointer">${icon('upload').replace('<svg', '<svg style="width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.8"')} ${t('data.import')}<input type="file" id="importFile" accept="application/json,.json" class="sr"></label>
        <button class="btn ghost" data-act="wipe" style="color:var(--danger);border-color:var(--danger)">${t('data.delete')}</button></div>
      </article>
      <article class="card solid section" data-reveal>
        <div class="setting"><b>${t('settings.install')}</b><button class="btn sm soft" data-act="install" aria-label="${t('settings.install')}">↗</button></div>
        <div class="setting"><b>${t('settings.plans')}</b><button class="btn sm soft" data-go="plans" aria-label="${t('settings.plans')}">↗</button></div>
        <div class="setting"><b>${t('settings.privacy')}</b><button class="btn sm soft" data-go="privacy" aria-label="${t('settings.privacy')}">↗</button></div>
        <div class="row"><button class="btn soft" data-go="help">${t('launch.help')}</button><button class="btn soft" data-go="terms">${t('launch.terms')}</button><button class="btn soft" data-go="contact">${t('launch.contact')}</button></div><p class="note" style="margin-top:10px">Updated 19 November 2026 · Astronomy Engine 2.1.19 (MIT) · place data GeoNames (CC BY 4.0) when installed.</p>
      </article>`;
  };
  BV.pages.settings.mount = root => {
    $('#langSel', root).onchange = e => { commit(s => { s.settings.lang = e.target.value; }); applySettings(); BV.refresh(); };
    $('#scale', root).oninput = e => { if (commit(s => { s.settings.textScale = +e.target.value; })) document.documentElement.style.setProperty('--scale', e.target.value); };
    
    const rt = $('#remTime', root); if (rt) rt.onchange = e => commit(s => { s.settings.reminder.time = e.target.value; });
    $('#importFile', root).onchange = e => importBackup(e.target.files[0]);
  };
  Object.assign(BV.actions, {
    set(el) { const k = el.dataset.k, v = el.dataset.v; if (commit(s => { s.settings[k] = v; })) { applySettings(); BV.refresh(); } },
    toggleNum() { commit(s => { s.settings.numberOnToday = !s.settings.numberOnToday; }); BV.refresh(); },
    async toggleRem() {
      const on = !state.settings.reminder.on;
      if (on && 'Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch { /* ignore */ } }
      if (on && (!('Notification' in window) || Notification.permission === 'denied')) toast('Notifications are blocked in this browser. You can still use Belivune normally.');
      commit(s => { s.settings.reminder.on = on; }); BV.refresh();
    },
    saveProfile() { if (commit(s => { s.profile.name = $('#pName').value.trim().slice(0, 40); s.profile.anchor = $('#pAnchor').value.trim().slice(0, 160); })) toast('✓'); },
    export() { download('belivune-backup-' + today() + '.json', BV.exportData()); if (!loadInfo.issue) commit(s => { s.settings.lastBackup = new Date().toISOString(); }); BV.refresh(); toast('Backup downloaded. Keep it somewhere private.'); },
    wipe() {
      sheet(`<div class="sheet-head"><h2 class="h-m">${t('data.delete')}</h2><button class="icon-btn" data-close aria-label="${t('close')}">${icon('x')}</button></div>
        <p class="muted small">Removes journal, check-ins, preferences and earlier-version data from this browser. Export first if you want a copy.</p>
        <label class="field" style="margin-top:12px"><span>${t('data.deleteConfirm')}</span><input class="input" id="wipeIn" autocomplete="off"></label>
        <button class="btn block" id="wipeGo" style="margin-top:14px;background:#c0463d;color:#fff" disabled>${t('data.delete')}</button>`,
        (d, close) => {
          const inp = $('#wipeIn', d), btn = $('#wipeGo', d);
          inp.oninput = () => { btn.disabled = inp.value.trim().toUpperCase() !== 'DELETE'; };
          btn.onclick = () => {
            try { [Store.V2, Store.V1, Store.KEY].forEach(k => storage.removeItem(k)); savedRaw = null; loadInfo.issue = false; } catch { toast(t('release.saveFailed')); return; }
            const lang = state.settings.lang; state = Store.defaults(); state.settings.lang = lang; BV.state = state; BV.clearMemory && BV.clearMemory();
            close(); applySettings(); go('today'); toast(t('data.deleted')); showOnboarding();
          };
        });
    },
    install() {
      if (installPrompt) { installPrompt.prompt(); installPrompt = null; return; }
      sheet(`<div class="sheet-head"><h2 class="h-m">${t('settings.install')}</h2><button class="icon-btn" data-close aria-label="${t('close')}">${icon('x')}</button></div>
        <div class="stack"><div class="card tint-sky"><b>iPhone / iPad</b><p class="small">Open in Safari → Share → Add to Home Screen.</p></div>
        <div class="card tint-lime"><b>Android / Desktop</b><p class="small">Browser menu → Install app or Add to Home screen.</p></div>
        <p class="note">Installed apps work offline after the first visit. Home-screen apps may keep separate storage — export a backup before switching.</p></div>`);
    }
  });
  function importBackup(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast(t('data.importBad')); return; }
    const fr = new FileReader();
    fr.onload = () => {
      const r = Store.restore(String(fr.result));
      if (!r.ok) { toast(t('data.importBad')); return; }
      sheet(`<div class="sheet-head"><h2 class="h-m">${t('data.import')}</h2><button class="icon-btn" data-close aria-label="${t('close')}">${icon('x')}</button></div>
        <p class="muted small">From ${esc(r.from)} backup: ${r.counts.entries} journal entries · ${r.counts.checkins} check-ins · ${r.counts.sessions} practices. This replaces what is on this device now.</p>
        <div class="row" style="margin-top:14px"><button class="btn primary" id="impGo">${t('data.import')}</button><button class="btn soft" data-close>${t('cancel')}</button></div>`,
        (d, close) => $('#impGo', d).onclick = () => {
          const prev = state, previousIssue = loadInfo.issue; loadInfo.issue = false; state = r.state; BV.state = state;
          if (!state.settings.lang) state.settings.lang = prev.settings.lang;
          if (!persist()) { loadInfo.issue = previousIssue; state = prev; BV.state = state; return; }
          close(); BV.clearMemory?.(); applySettings(); toast(t('data.importOk')); go('today');
        });
    };
    fr.onerror = () => toast(t('data.importBad'));
    fr.readAsText(file);
  }

  /* ---------- PLANS & PRIVACY ---------- */
  BV.pages.plans = () => `<button class="link" data-go="me">${t('back')}</button><div class="greet"><p class="eyebrow">${t('release.preview')}</p><h1 class="h-xl">${t('release.included')}</h1><p class="lead">${t('release.free')}</p></div><div class="grid-2 section">${['nav.today','nav.journal','nav.explore','nav.me'].map((k,i) => `<article class="card solid"><h2 class="h-m">${t(k)}</h2><p class="muted">${t(['today.sub','journal.placeholder','lang.note','me.noStreak'][i])}</p><button class="btn soft" data-go="${['today','journal','explore','me'][i]}">${t(k)} →</button></article>`).join('')}</div>`;
  BV.pages.privacy = () => `<button class="link" data-go="me">${icon('back')} ${t('back')}</button>
    <div class="greet"><h1 class="h-xl">${t('settings.privacy')}</h1><p class="lead">Plain-language summary of how this preview behaves.</p></div>
    <div class="stack section">${[
      ['Your words stay here', 'Journal, check-ins, moods and preferences are saved in this browser only. There is no Belivune account or server database. Hosting may keep standard request logs.'],
      ['Nothing reads your writing', 'No AI service, analytics or advertising SDK is included. Birth details for charts stay in this tab unless you choose to remember a birth date for numerology.'],
      ['You hold the keys', 'Export a JSON backup any time, restore it on another device, or delete everything with one confirmation.'],
      ['What readings are', 'Planet positions are calculated (Astronomy Engine). Astrology, numerology and tarot interpretations are original symbolic reflections — not predictions, diagnoses or professional advice.'],
      ['If you are struggling', 'Belivune is not a crisis or medical service. If you feel unsafe, contact local emergency services or a trusted person.']
    ].map(([h, p]) => `<article class="card solid" data-reveal><h2 class="h-m">${h}</h2><p class="muted" style="margin-top:6px">${p}</p></article>`).join('')}</div>`;

  /* ---------- ONBOARDING ---------- */
  function showOnboarding() {
    let step = 0, goal = '', name = state.profile.name;
    const host = $('#onb');
    $('.shell').inert = true; $('#tabbar').inert = true;
    const draw = () => {
      const dots = `<div class="dots">${[0, 1, 2].map(i => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>`;
      const slides = [
        `<div class="onb-orb" aria-hidden="true"></div><h1 class="h-xl">${t('onb.1t')}</h1><p class="lead" style="margin:12px 0 18px">${t('onb.1s')}</p>
         <select class="input" id="onbLang" aria-label="${t('settings.lang')}" style="max-width:260px;margin:auto">${Object.entries(I18N.LANGS).map(([k, v]) => `<option value="${k}" ${I18N.lang === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select>`,
        `<h1 class="h-l">${t('onb.2t')}</h1><p class="lead" style="margin-top:8px">${t('onb.2s')}</p>
         <div class="focus-grid">${Object.entries(B.goals).map(([k, v]) => `<button data-g="${k}" aria-pressed="${goal === k}"><b>${esc(v.title)}</b><small>${esc(v.sign)}</small></button>`).join('')}</div>
         <label class="field" style="margin-top:16px;text-align:start"><span>${t('onb.name')}</span><input class="input" id="onbName" maxlength="40" value="${esc(name)}" autocomplete="nickname"></label>`,
        `<div class="onb-orb" aria-hidden="true" style="width:110px;height:110px"></div><h1 class="h-l">${t('onb.3t')}</h1><p class="lead" style="margin-top:10px">${t('onb.3s')}</p>`
      ];
      host.innerHTML = `<div class="onb" role="dialog" aria-modal="true" aria-label="Welcome"><div class="onb-inner"><div class="slide">${slides[step]}</div>${dots}
        <div class="row" style="justify-content:center"><button class="btn primary" id="onbNext" style="min-width:180px">${step < 2 ? t('continue') : t('onb.start')} ${icon('arrow').replace('<svg', '<svg style="width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2"')}</button>
        ${step < 2 ? `<button class="btn soft" id="onbSkip">${t('skip')}</button>` : ''}</div></div></div>`;
      const ls = $('#onbLang'); if (ls) ls.onchange = e => { state.settings.lang = e.target.value; applySettings(); draw(); };
      $$('[data-g]', host).forEach(b => b.onclick = () => { goal = b.dataset.g; $$('[data-g]', host).forEach(x => x.setAttribute('aria-pressed', String(x === b))); Motion.haptic(); });
      const nm = $('#onbName'); if (nm) nm.oninput = e => { name = e.target.value; };
      $('#onbNext').onclick = () => { if (step < 2) { step++; Motion.swap(draw); } else finish(); };
      const sk = $('#onbSkip'); if (sk) sk.onclick = finish;
      $('#onbNext').focus();
    };
    const finish = () => {
      if (!commit(s => { s.profile.onboarded = true; s.profile.name = (name || '').trim().slice(0, 40); if (goal) { s.becoming.goal = goal; s.becoming.sign = B.goals[goal].sign; } if (!s.settings.lang) s.settings.lang = I18N.lang; })) return;
      $('.shell').inert = false; $('#tabbar').inert = false;
      const el = $('.onb', host); if (el && Motion.on()) { el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.03)' }], { duration: 350, easing: 'ease-in' }).onfinish = () => { host.innerHTML = ''; }; } else host.innerHTML = '';
      go('today');
    };
    draw();
  }

  /* ---------- reminders (honest: only while app/browser runs) ---------- */
  function reminderTick() {
    const r = state.settings.reminder; if (!r.on || !('Notification' in window) || Notification.permission !== 'granted') return;
    const now = new Date(), [h, m] = r.time.split(':').map(Number);
    if (r.last === today() || now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
    if (todaysEvidence() || state.entries.some(e => Store.dayKey(new Date(e.at)) === today())) return;
    commit(s => { s.settings.reminder.last = today(); });
    const body = state.becoming.goal ? currentPromise().action : t('today.sub');
    const opts = { body, icon: 'icons/icon-192.png', tag: 'belivune-daily', silent: true };
    navigator.serviceWorker?.ready.then(reg => reg.showNotification('Belivune', opts)).catch(() => { try { new Notification('Belivune', opts); } catch { /* ignore */ } });
  }

  /* ---------- boot ---------- */
  function boot() {
    loadInfo = Store.load(storage); state = loadInfo.state; BV.state = state;
    Object.defineProperty(BV, 'state', { get: () => state, set: v => { state = v; }, configurable: true });
    if (!state.settings.lang) state.settings.lang = I18N.detect(navigator.languages || [navigator.language]);
    if (loadInfo.source === 'migrated') persist();
    Motion.init(); applySettings();
    $('#themeBtn').onclick = () => { const dark = document.documentElement.dataset.theme === 'dark'; commit(s => { s.settings.theme = dark ? 'light' : 'dark'; }); Motion.swap(applySettings); };
    $('#settingsBtn').onclick = () => go('settings');
    render(location.hash.slice(1) || new URLSearchParams(location.search).get('screen') || 'today');
    if (loadInfo.issue) toast('Saved data could not be read. A fresh session started; your old data was not deleted.');
    else if (loadInfo.source === 'migrated') toast('Your earlier reflections moved over safely.');
    if (!state.profile.onboarded && !loadInfo.issue) showOnboarding();
    window.addEventListener('offline', () => toast(t('offline')));
    setInterval(() => { if (today() !== lastDay) { lastDay = today(); if (route === 'today') BV.refresh(); } reminderTick(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { reminderTick(); if (today() !== lastDay) { lastDay = today(); BV.refresh(); } } });

  }
  BV.applySettings = applySettings;
  document.addEventListener('DOMContentLoaded', boot);
})();

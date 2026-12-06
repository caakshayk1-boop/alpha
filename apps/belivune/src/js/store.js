/* Belivune v12 · state model, migration, backup/restore. Pure functions; no DOM. */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Becoming = isNode ? require('../engine/becoming-model.js') : root.Becoming;
  const Growth = isNode ? require('../engine/growth-model.js') : root.Growth;
  const KEY = 'belivune-v3', V2 = 'belivune-v2', V1 = 'luma-ritual-v1', SCHEMA = 3;
  const LANGS = ['en', 'ms', 'id', 'hi', 'es', 'ar'];
  const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
  const str = (v, max, d = '') => (typeof v === 'string' ? v.slice(0, max) : d);
  const okDate = v => typeof v === 'string' && Number.isFinite(Date.parse(v));

  function dayKey(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function uid() {
    try { return root.crypto.randomUUID(); } catch { return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }
  }
  function defaults() {
    return {
      version: SCHEMA,
      settings: { lang: '', theme: 'system', motion: 'full', textScale: 1, reminder: { on: false, time: '20:00', last: '' }, numberOnToday: true, lastBackup: '' },
      profile: { name: '', anchor: '', onboarded: false },
      birthProfile: null,
      entries: [], draft: '', sessions: [], moods: {}, favorites: [],
      numerology: { birth: '' },
      becoming: Becoming.empty(), growth: Growth.empty()
    };
  }
  function clean(raw) {
    const s = defaults();
    if (!raw || typeof raw !== 'object') return s;
    const st = raw.settings || {};
    if (okDate(st.lastBackup)) s.settings.lastBackup = st.lastBackup;
    if (LANGS.includes(st.lang)) s.settings.lang = st.lang;
    if (['system', 'light', 'dark'].includes(st.theme)) s.settings.theme = st.theme;
    if (['full', 'calm', 'off'].includes(st.motion)) s.settings.motion = st.motion;
    if (Number.isFinite(st.textScale)) s.settings.textScale = Math.min(1.3, Math.max(0.9, st.textScale));
    if (st.reminder && typeof st.reminder === 'object') {
      s.settings.reminder.on = st.reminder.on === true;
      if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(st.reminder.time)) s.settings.reminder.time = st.reminder.time;
      if (ISO_DAY.test(st.reminder.last)) s.settings.reminder.last = st.reminder.last;
    }
    s.settings.numberOnToday = st.numberOnToday !== false;
    const p = raw.profile || {};
    s.profile = { name: str(p.name, 40), anchor: str(p.anchor, 160), onboarded: p.onboarded === true };
    const bp = raw.birthProfile;
    if (bp && typeof bp === 'object' && ISO_DAY.test(bp.birth)) {
      const zone = str(bp.zone, 80, 'UTC');
      try { new Intl.DateTimeFormat('en', { timeZone: zone });
        s.birthProfile = { birth: bp.birth, time: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(bp.time) ? bp.time : '', known: bp.known !== false, zone,
          lat: Number.isFinite(Number(bp.lat)) && bp.lat !== '' && Math.abs(Number(bp.lat)) <= 90 ? String(bp.lat) : '',
          lon: Number.isFinite(Number(bp.lon)) && bp.lon !== '' && Math.abs(Number(bp.lon)) <= 180 ? String(bp.lon) : '',
          place: str(bp.place, 160), cc: str(bp.cc, 2), offset: /^[+-]\d{2}:\d{2}$/.test(bp.offset) ? bp.offset : '' };
      } catch { /* Reject invalid zones; leave existing journal data intact. */ }
    }
    if (Array.isArray(raw.entries)) s.entries = raw.entries
      .filter(e => e && typeof e.id === 'string' && typeof e.text === 'string' && okDate(e.at))
      .map(e => ({ id: e.id, at: e.at, text: e.text.slice(0, 4000), mood: Number.isInteger(e.mood) && e.mood >= 1 && e.mood <= 5 ? e.mood : null }));
    s.draft = str(raw.draft, 4000);
    if (Array.isArray(raw.sessions)) s.sessions = raw.sessions
      .filter(x => x && typeof x.id === 'string' && okDate(x.at) && ISO_DAY.test(x.day) && Number.isFinite(x.seconds) && x.seconds >= 0)
      .map(x => ({ id: x.id, at: x.at, day: x.day, seconds: Math.round(x.seconds), kind: str(x.kind, 40, 'breathe'), helpful: typeof x.helpful === 'boolean' ? x.helpful : null }));
    if (raw.moods && typeof raw.moods === 'object' && !Array.isArray(raw.moods))
      for (const [k, v] of Object.entries(raw.moods)) if (ISO_DAY.test(k) && Number.isInteger(v) && v >= 1 && v <= 5) s.moods[k] = v;
    if (Array.isArray(raw.favorites)) s.favorites = raw.favorites.filter(x => typeof x === 'string').slice(0, 200);
    if (raw.numerology && typeof raw.numerology.birth === 'string' && ISO_DAY.test(raw.numerology.birth)) s.numerology.birth = raw.numerology.birth;
    s.becoming = Becoming.clean(raw.becoming);
    s.growth = Growth.clean(raw.growth);
    return s;
  }
  /* v11 (belivune-v2) and v6 (luma-ritual-v1) → v3. Nothing is discarded that v3 can represent. */
  function migrateV2(old) {
    if (!old || typeof old !== 'object') return defaults();
    const draft = {
      settings: {
        theme: old.theme === 'night' ? 'dark' : old.theme === 'day' ? 'light' : 'system',
        motion: old.motion === false ? 'off' : 'full',
        numberOnToday: !(old.numerology && old.numerology.enabled === false)
      },
      profile: { name: old.personal && old.personal.name, anchor: old.personal && old.personal.anchor, onboarded: true },
      entries: Array.isArray(old.entries) ? old.entries : [],
      draft: old.draft,
      sessions: Array.isArray(old.sessions) ? old.sessions.map(x => x && ({ ...x, kind: 'practice:' + (x.ritualId || 'legacy') })) : [],
      favorites: old.favorites,
      numerology: old.numerology,
      becoming: old.becoming, growth: old.growth
    };
    return clean(draft);
  }
  function load(storage) {
    const out = { state: defaults(), source: 'new', issue: false };
    try {
      const v3 = storage.getItem(KEY);
      if (v3) { const parsed = JSON.parse(v3); if (!parsed || parsed.version !== SCHEMA || !Array.isArray(parsed.entries)) throw Error('Invalid saved state'); out.state = clean(parsed); out.source = 'v3'; return out; }
      const v2 = storage.getItem(V2) || storage.getItem(V1);
      if (v2) { out.state = migrateV2(JSON.parse(v2)); out.source = 'migrated'; }
    } catch { out.issue = true; }
    return out;
  }
  function save(storage, state) {
    try { storage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
  }
  function backup(state, now = new Date()) {
    return JSON.stringify({ app: 'belivune', schema: SCHEMA, exportedAt: now.toISOString(), data: state }, null, 2);
  }
  /* Accepts v12 backups and raw v11 exports. Returns {ok, state, from, counts}. */
  function restore(text) {
    let raw;
    try { raw = JSON.parse(text); } catch { return { ok: false }; }
    if (!raw || typeof raw !== 'object') return { ok: false };
    let state, from;
    if (raw.app === 'belivune' && raw.schema === SCHEMA && raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data) && raw.data.version === SCHEMA) { state = clean(raw.data); from = 'v12'; }
    else if (!raw.app && (raw.version === 2 || ('personal' in raw && Array.isArray(raw.entries)))) { state = migrateV2(raw); from = 'v11'; }
    else return { ok: false };
    state.profile.onboarded = true;
    return { ok: true, state, from, counts: { entries: state.entries.length, checkins: state.becoming.evidence.length, sessions: state.sessions.length } };
  }
  function activeDays(state, days = 28, now = new Date()) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      const k = dayKey(d);
      const level =
        (state.becoming.evidence.some(e => e.day === k && e.outcome !== 'skipped') ? 1 : 0) +
        (state.sessions.some(s => s.day === k) ? 1 : 0) +
        (state.entries.some(e => dayKey(new Date(e.at)) === k) ? 1 : 0) +
        (state.moods[k] ? 1 : 0);
      out.push({ key: k, date: d, level });
    }
    return out;
  }
  function stats(state, now = new Date()) {
    const days = activeDays(state, 28, now);
    return {
      days, active: days.filter(d => d.level > 0).length,
      checkins: state.becoming.evidence.length,
      minutes: Math.round(state.sessions.reduce((n, s) => n + s.seconds, 0) / 60),
      entries: state.entries.length,
      helped: state.becoming.evidence.filter(e => e.helpful === 'yes').slice(-5).reverse()
    };
  }
  const api = { KEY, V2, V1, SCHEMA, LANGS, dayKey, uid, defaults, clean, migrateV2, load, save, backup, restore, activeDays, stats };
  if (isNode) module.exports = api; else root.Store = api;
})(globalThis);

/* v12 state: cleaning, v11 → v12 migration, backup/restore, activity stats. */
const assert = require('node:assert/strict'), path = require('path');
const S = require(path.join(__dirname, '../dist/js/store.js'));
const d = S.defaults(); assert.equal(d.version, 3); assert.equal(d.settings.theme, 'system'); assert.equal(d.profile.onboarded, false);
const junk = S.clean({ settings: { lang: 'xx', theme: 'neon', motion: 1, textScale: 9, reminder: { on: 'yes', time: '99' } }, entries: [{ id: 1 }, null, { id: 'a', at: 'nope', text: 'x' }], moods: { bad: 9, '2026-10-01': 3 }, sessions: 'x' });
assert.equal(junk.settings.lang, ''); assert.equal(junk.settings.theme, 'system'); assert.equal(junk.settings.motion, 'full'); assert.equal(junk.settings.textScale, 1.3);
assert.equal(junk.settings.reminder.on, false); assert.equal(junk.entries.length, 0); assert.deepEqual(junk.moods, { '2026-10-01': 3 }); assert.equal(junk.sessions.length, 0);
console.log('PASS clean: malformed values rejected or clamped');
const v11 = { version: 2, path: 'faith', value: 'trust', minutes: 3, theme: 'night', motion: false,
  sessions: [{ id: 's1', at: '2026-10-12T10:00:00Z', day: '2026-10-12', seconds: 180, ritualId: 'trust', helpful: true }],
  entries: [{ id: 'e1', at: '2026-10-12T10:05:00Z', text: '<b>Keep</b> my earlier thought' }], favorites: ['hope'], draft: 'half a thought',
  numerology: { enabled: false, birth: '1991-07-28' }, personal: { name: 'Akshay', anchor: 'Be present' },
  becoming: { goal: 'follow', sign: 'Keep one promise', promises: { '2026-10-12:follow': { goal: 'follow', day: '2026-10-12', action: 'Two minutes', before: 3 } },
    evidence: [{ id: 'v1', goal: 'follow', day: '2026-10-12', action: 'Two minutes', outcome: 'done', helpful: 'yes', before: 3, after: 4 }] },
  growth: { purpose: { value: 'Patience', care: 'Family', step: 'Listen' }, tarot: { index: 17, day: '2026-10-12' } } };
const m = S.migrateV2(v11);
assert.equal(m.settings.theme, 'dark'); assert.equal(m.settings.motion, 'off'); assert.equal(m.settings.numberOnToday, false);
assert.equal(m.profile.name, 'Akshay'); assert.equal(m.profile.anchor, 'Be present'); assert.equal(m.profile.onboarded, true);
assert.equal(m.entries[0].text, '<b>Keep</b> my earlier thought'); assert.equal(m.sessions[0].kind, 'practice:trust'); assert.equal(m.sessions[0].helpful, true);
assert.equal(m.draft, 'half a thought'); assert.equal(m.numerology.birth, '1991-07-28'); assert.equal(m.becoming.evidence[0].helpful, 'yes'); assert.equal(m.growth.purpose.value, 'Patience'); assert.equal(m.growth.tarot.index, 17);
const mem = k => { const s = { ...k }; return { getItem: x => s[x] ?? null, setItem: (x, v) => { s[x] = v; }, removeItem: x => delete s[x], dump: () => s }; };
const store = mem({ 'belivune-v2': JSON.stringify(v11) }); const L = S.load(store); assert.equal(L.source, 'migrated'); assert.equal(L.state.entries.length, 1);
assert.ok(store.getItem('belivune-v2'), 'v11 key is never deleted by migration');
assert.equal(S.load(mem({ 'luma-ritual-v1': JSON.stringify({ entries: v11.entries }) })).source, 'migrated');
assert.equal(S.load(mem({ 'belivune-v3': '{broken' })).issue, true);
console.log('PASS migration: every v11 field carried over; v11 key left intact as a fallback; corrupt data detected');
const back = S.backup(m, new Date('2026-10-14T00:00:00Z')); const rr = S.restore(back);
assert.equal(rr.ok, true); assert.equal(rr.from, 'v12'); assert.deepEqual(rr.state.entries, m.entries); assert.equal(rr.counts.checkins, 1);
const r11 = S.restore(JSON.stringify({ exportedAt: 'x', ...v11 })); assert.equal(r11.ok, true); assert.equal(r11.from, 'v11'); assert.equal(r11.state.entries.length, 1);
for (const bad of ['not json', '[]', '{"hello":1}', 'null']) assert.equal(S.restore(bad).ok, false);
const fail = { setItem() { throw new Error('quota'); } }; assert.equal(S.save(fail, m), false);
console.log('PASS backup/restore: round-trip, v11 export import, foreign JSON rejected, quota failure reported');
const now = new Date(2026, 9, 14, 9); const st = S.stats({ ...m, moods: { '2026-10-14': 4 } }, now);
assert.equal(st.days.length, 28); assert.equal(st.active, 2); assert.equal(st.minutes, 3); assert.equal(st.helped.length, 1);
console.log('PASS stats: 28-day rhythm counts real activity only');

// Release regression: backups from a future schema must not silently erase data.
assert.equal(S.restore(JSON.stringify({app:'belivune',schema:99,data:{version:99}})).ok,false);
assert.equal(S.restore(JSON.stringify({app:'belivune',schema:3,data:[]})).ok,false);
assert.equal(S.restore(JSON.stringify({becoming:{}})).ok,false);
assert.equal(S.clean({settings:{reminder:{time:'29:99'}}}).settings.reminder.time,'20:00');
assert.equal(S.clean({settings:{lastBackup:'2026-11-12T12:00:00Z'}}).settings.lastBackup,'2026-11-12T12:00:00Z');
console.log('PASS release: future/foreign backups rejected, reminder time validated, backup timestamp retained');
const birthProfile={birth:'1990-06-15',time:'09:30',known:true,zone:'Asia/Kuala_Lumpur',lat:'3.14',lon:'101.69',place:'Kuala Lumpur',cc:'MY',offset:''};
const withBirth=S.clean({...S.defaults(),birthProfile});
assert.deepEqual(S.restore(S.backup(withBirth)).state.birthProfile,birthProfile);
assert.equal(S.clean({...withBirth,birthProfile:{...birthProfile,zone:'Fake/Zone'}}).birthProfile,null);
assert.equal(S.clean(S.defaults()).birthProfile,null);
console.log('PASS optional birth profile backup/restore, invalid zone rejection, old-schema compatibility');

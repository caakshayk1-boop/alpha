// T06/T07: "Export everything" is one round trip. Run by `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { BACKUP_SCHEMA, BACKUP_VERSION, COLLECTIONS, backupReminder, emptyDesk, mergeDesk, parseBackup, reportLines, serializeBackup, type DeskState } from '../src/lib/desk/backup.ts';
import { DESK_KEYS, restoreDeskFile } from '../src/lib/desk/store.ts';
import { buildCard, serializeLibrary } from '../src/lib/desk/card.ts';
import { serializeJournal, type JournalEntry } from '../src/lib/desk/journal.ts';

const card = buildCard({ question: 'Can TCS hold margins?', companies: [{ sym: 'TCS', name: 'Tata Consultancy Services', price: 3100, priceAsOf: '2026-10-21' }], nextResults: { TCS: '2027-01-10' }, decision: { thesis: null, against: 'Margins under 22%', unknowns: null, reviewOn: '2026-11-15', reviewWhen: null } }, new Date('2026-10-21T06:00:00Z'));
const entry: JournalEntry = { id: 'j1', date: '2026-10-20', sym: 'INFY', action: 'watching', why: 'Waiting for the deal pipeline to show up in revenue', price: 1500, stop: 1400, target: null };
const full = (): DeskState => ({
  watchlist: ['TCS', 'INFY', 'M&M'],
  cards: [card],
  journal: [entry],
  conditions: ['TCS: rsi < 30', 'roce < 15'],
  screens: [{ name: 'Quality IT', conds: [{ f: 'roce', op: '>=', v: '20' }], flags: [], sector: 'IT', tier: 'large', nl: { text: 'large cap IT', off: [] } }],
  reviews: { TCS: { v: 1, at: '2026-10-20T10:00:00.000Z', data: '2026-10-20', price: 3050, q: 80, g: 55, val: 40, tech: 61, risk: 'LOW', next: '2027-01-10', elig: 'pass' } },
});

test('backup: one export restores every collection into an empty browser', () => {
  const text = serializeBackup(full(), new Date('2026-10-22T00:00:00Z'));
  const head = JSON.parse(text);
  assert.equal(head.schema, BACKUP_SCHEMA);
  assert.equal(head.version, BACKUP_VERSION);
  for (const c of COLLECTIONS) assert.ok(c in head, `the file carries ${c}`);
  const p = parseBackup(text);
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.deepEqual(p.warnings, []);
  const m = mergeDesk(emptyDesk(), p.data);
  assert.deepEqual(m.next, full());
  assert.deepEqual(m.changed, [...COLLECTIONS]);
});

test('backup: importing the same file twice creates no duplicates and changes nothing the second time', () => {
  const p = parseBackup(serializeBackup(full()));
  assert.ok(p.ok);
  if (!p.ok) return;
  const once = mergeDesk(full(), p.data);
  assert.deepEqual(once.next, full());
  assert.deepEqual(once.changed, []);
  for (const c of COLLECTIONS) assert.equal(once.report[c]?.added, 0, c);
  const twice = mergeDesk(mergeDesk(emptyDesk(), p.data).next, p.data);
  assert.deepEqual(twice.next, full());
  assert.ok(reportLines(twice).every((l) => /skipped/.test(l)));
});

test('backup: merge is a union; the later edit of the same record wins, nothing is lost', () => {
  const mine = full();
  const edited = { ...card, question: 'Edited later', updatedAt: '2026-10-22T09:00:00.000Z' };
  const older = { ...entry, why: 'An older copy of the same entry', updatedAt: undefined };
  const theirs: Partial<DeskState> = { watchlist: ['TCS', 'HDFCBANK'], cards: [edited], journal: [older, { ...entry, id: 'j2' }], conditions: ['tcs:  RSI < 30', 'pe < 20'] };
  const m = mergeDesk(mine, theirs);
  assert.deepEqual(m.next.watchlist, ['TCS', 'INFY', 'M&M', 'HDFCBANK']);
  assert.equal(m.next.cards.length, 1);
  assert.equal(m.next.cards[0].question, 'Edited later');
  assert.equal(m.report.cards?.updated, 1);
  assert.equal(m.next.journal.find((e) => e.id === 'j1')?.why, entry.why, 'an undated copy never overwrites this browser');
  assert.equal(m.next.journal.length, 2);
  assert.deepEqual(m.next.conditions, ['TCS: rsi < 30', 'roce < 15', 'pe < 20'], 'the same condition with other spacing or case is one condition');
  assert.equal(m.next.screens.length, 1, 'a collection the file does not carry is left alone');
  const back = mergeDesk(m.next, { cards: [card] });
  assert.equal(back.next.cards[0].question, 'Edited later', 'an older copy does not undo a later edit');
});

test('backup: malformed JSON, a foreign file and an empty file are refused with a reason', () => {
  for (const bad of ['{not json', '', '[1,2,3]', 'null', JSON.stringify({ schema: 'someone.else', version: 1 })]) {
    const p = parseBackup(bad);
    assert.ok(!p.ok, bad);
    if (!p.ok) assert.ok(p.error.length > 20);
  }
  const v0 = parseBackup(JSON.stringify({ schema: BACKUP_SCHEMA, version: 'one' }));
  assert.ok(!v0.ok && /version/.test(v0.error));
});

test('backup: a file from a newer version is refused, not half-read', () => {
  const p = parseBackup(JSON.stringify({ ...JSON.parse(serializeBackup(full())), version: BACKUP_VERSION + 1 }));
  assert.ok(!p.ok && /newer version/.test(p.error));
  const j = parseBackup(JSON.stringify({ kind: 'alpha-journal', version: 2, entries: [] }));
  assert.ok(!j.ok && /newer version/.test(j.error));
});

test('backup: a file missing collections reads what it has, says what it lacks, and leaves the rest alone', () => {
  const partial = JSON.stringify({ schema: BACKUP_SCHEMA, version: 1, exportedAt: '2026-10-22T00:00:00Z', watchlist: ['RELIANCE'], journal: 'oops' });
  const p = parseBackup(partial);
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.deepEqual(Object.keys(p.data), ['watchlist']);
  assert.ok(p.warnings.some((w) => /no research cards, conditions, saved screens, review snapshots/.test(w)), p.warnings.join(' | '));
  assert.ok(p.warnings.some((w) => /Journal entries .* not in the expected shape/.test(w)));
  const m = mergeDesk(full(), p.data);
  assert.deepEqual(m.next, { ...full(), watchlist: [...full().watchlist, 'RELIANCE'] });
});

test('backup: older Alpha exports still import (library, single card, journal file)', () => {
  const lib = parseBackup(serializeLibrary(['TCS'], [card]));
  assert.ok(lib.ok && lib.kind === 'library' && lib.data.cards?.length === 1 && lib.data.watchlist?.[0] === 'TCS' && !('journal' in lib.data));
  const j = parseBackup(serializeJournal([entry, { ...entry, id: '' }]));
  assert.ok(j.ok && j.kind === 'journal' && j.data.journal?.length === 1 && j.warnings.some((w) => /Skipped 1 journal entry/.test(w)));
});

test('backup: imported text is data, never markup', () => {
  const evil = '<img src=x onerror="alert(1)">';
  const text = serializeBackup({ ...emptyDesk(), cards: [{ ...card, question: evil, note: `<script>alert(1)</script>` }], screens: [{ name: evil, conds: [], flags: [], sector: '', tier: '' }], watchlist: ['<b>X</b>', 'TCS'] });
  const p = parseBackup(text);
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.equal(p.data.cards?.[0].question, evil, 'kept as the literal string it was; React renders it as text');
  assert.deepEqual(p.data.watchlist, ['TCS'], 'a symbol that is not a symbol is dropped');
  assert.ok(p.warnings.some((w) => /no valid symbol/.test(w)));
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
  const desk = walk(new URL('../src/islands', import.meta.url).pathname).map((f) => readFileSync(f, 'utf8')).join('\n');   // the new Alpha: every island, the Desk's among them
  assert.doesNotMatch(desk, /dangerouslySetInnerHTML|innerHTML|eval\(|new Function/);
});

test('backup: the reminder appears when nothing was exported or the last export is over 14 days old', () => {
  const now = new Date('2026-10-22T00:00:00Z');
  assert.equal(backupReminder(emptyDesk(), null, now), null, 'nothing saved, nothing to remind');
  assert.equal(backupReminder(full(), null, now), 'never');
  assert.equal(backupReminder(full(), '2026-10-01T00:00:00Z', now), 'stale');
  assert.equal(backupReminder(full(), '2026-10-15T00:00:00Z', now), null);
});


function memory(initial: [string, string][] = []) {
  const bytes = new Map(initial), setCalls: string[] = [];
  const store = { getItem: (key: string) => bytes.get(key) ?? null,
    setItem: (key: string, value: string) => { setCalls.push(key); bytes.set(key, value); } };
  return { bytes, setCalls, store };
}

test('verified Alpha restore confirms every written collection and does not write on exact repeat', () => {
  const { store, bytes, setCalls } = memory();
  const notified: string[] = [];
  const restore = () => restoreDeskFile(serializeBackup(full()), () => store, (c) => notified.push(c));
  const first = restore();
  assert.equal(first.kind, 'complete');
  assert.deepEqual(notified, COLLECTIONS);
  for (const c of COLLECTIONS) assert.deepEqual(JSON.parse(bytes.get(DESK_KEYS[c])!), full()[c]);
  assert.ok(first.lines.every((line) => /added/.test(line)));
  const second = restore();
  assert.equal(second.kind, 'unchanged');
  assert.deepEqual(setCalls, COLLECTIONS.map((c) => DESK_KEYS[c]));
  assert.ok(second.lines.every((line) => /already here, skipped/.test(line)));
});

test('quota failure reports only persisted watchlist; repeat after recovery saves only the condition', () => {
  const { store, bytes, setCalls } = memory([[DESK_KEYS.watchlist, '["INFY"]'],[DESK_KEYS.conditions, '["pe < 25"]']]);
  const put = store.setItem;
  let denied = true;
  store.setItem = (k, v) => { if (k === DESK_KEYS.conditions && denied) throw new DOMException('Mock storage capacity', 'QuotaExceededError'); put(k, v); };
  const text = serializeBackup({ ...emptyDesk(), watchlist: ['TCS'], conditions: ['TCS: rsi < 30'] });
  const restore = () => restoreDeskFile(text, () => store, () => {});
  const bad = restore();
  assert.equal(bad.kind, 'partial');
  assert.deepEqual(setCalls, [DESK_KEYS.watchlist]);
  assert.deepEqual(JSON.parse(bytes.get(DESK_KEYS.watchlist)!), ['INFY', 'TCS']);
  assert.equal(bytes.get(DESK_KEYS.conditions), '["pe < 25"]');
  assert.ok(bad.lines.includes('Followed companies: 1 added.'));
  assert.ok(bad.lines.includes('Conditions: not saved. Previously saved data was unchanged.'));
  assert.ok(!bad.lines.some((line) => line.includes('Conditions: 1 added')));
  denied = false;
  const fixed = restore();
  assert.equal(fixed.kind, 'complete');
  assert.deepEqual(setCalls, [DESK_KEYS.watchlist, DESK_KEYS.conditions]);
  assert.ok(fixed.lines.includes('Followed companies: 1 already here, skipped.'));
  assert.ok(fixed.lines.includes('Conditions: 1 added.'));
  assert.deepEqual(JSON.parse(bytes.get(DESK_KEYS.conditions)!), ['pe < 25', 'TCS: rsi < 30']);
});

test('legacy library reads with recovery; globally denied storage writes nothing', () => {
  const { store, bytes, setCalls } = memory([[DESK_KEYS.conditions, '["pe < 25"]']]);
  const old = serializeLibrary(['TCS'], [card]);
  const denied = restoreDeskFile(old, () => { throw new DOMException('Mock browser rejection','SecurityError'); }, () => {});
  assert.equal(denied.kind,'blocked');
  assert.deepEqual(setCalls,[]);
  const unreadable = restoreDeskFile(old, () => ({ ...store, getItem: () => { throw new DOMException('Mock browser rejection','SecurityError'); } }), () => {});
  assert.equal(unreadable.kind,'blocked');
  assert.deepEqual(setCalls,[]);
  assert.ok(unreadable.lines.some((x) => /Followed companies: not imported/.test(x)));
  const restored = restoreDeskFile(old, () => store, () => {});
  assert.equal(restored.kind,'complete');
  assert.deepEqual(setCalls,[DESK_KEYS.watchlist, DESK_KEYS.cards]);
  assert.equal(bytes.get(DESK_KEYS.conditions),'["pe < 25"]');
  assert.ok(restored.lines.some(x=>x.includes('older research-library')));
});

test('acknowledged but mismatching reads and corrupted existing bytes never report a false addition', () => {
  const { store, bytes, setCalls } = memory([[DESK_KEYS.conditions,'not JSON']]);
  const put = store.setItem;
  store.setItem = (k,v) => { put(k, k === DESK_KEYS.watchlist ? '["OTHER"]' : v); };
  const r = restoreDeskFile(serializeBackup({ ...emptyDesk(), watchlist:['TCS'], conditions:['pe < 20'] }), () => store, () => {});
  assert.equal(r.kind, 'blocked');
  assert.deepEqual(setCalls,[DESK_KEYS.watchlist]);
  assert.equal(bytes.get(DESK_KEYS.conditions),'not JSON');
  assert.ok(r.lines.some(l=>l.includes('could not confirm what the browser saved')));
  assert.ok(r.lines.some(l=>l.includes('Existing browser data could not be read safely')));
  assert.ok(!r.lines.some(l=>l.includes('1 added')));
});

test('one earlier optimistic check detects intervening browser data before overwrite', () => {
  const { store, setCalls } = memory();
  let reads = 0;
  store.getItem = (k) => (k === DESK_KEYS.watchlist && reads++ > 0 ? '["INFY"]' : null);
  const r = restoreDeskFile(serializeBackup({ ...emptyDesk(), watchlist:['TCS'] }), () => store, () => {});
  assert.equal(r.kind, 'blocked');
  assert.deepEqual(setCalls,[]);
  assert.ok(r.lines.some(l=>l.includes('Browser data changed while preparing this import')));
});

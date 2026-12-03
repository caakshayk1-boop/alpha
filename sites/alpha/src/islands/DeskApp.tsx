import { useEffect, useMemo, useRef, useState } from 'react';
import { readDesk, writeDesk, readLastExport, markExported, downloadText, STORE_EVENT, CARDS_EVENT, DESK_KEYS, restoreDeskFile, type DeskRestoreResult } from '../lib/desk/store.ts';
import { backupReminder, serializeBackup, type DeskState } from '../lib/desk/backup.ts';
import { makeEntry, outcome, reviewDue, type JournalEntry } from '../lib/desk/journal.ts';
import { buildCard, newId, type ResearchCard } from '../lib/desk/card.ts';
import { check, parseCondition } from '../lib/desk/conditions.ts';

/** My Desk (the new Alpha; ApexPro's Desk features folded in): the companies you follow, your notes (research cards), decisions with review
 *  dates, checkpoints (data conditions checked against the latest screen), and one backup file for all of it. Everything stays in this
 *  browser under the old Alpha's keys, so nothing saved before is lost. Text you write is rendered as text, never as markup. */
type Lite = { as_of: string | null; rows: [string, string, string | null, string | null, number | null, number | null, number | null, number | null, number | null, number | null, number | null][] };
const TABS = [['follow', 'Following'], ['notes', 'Notes'], ['journal', 'Decisions'], ['checks', 'Checkpoints'], ['backup', 'Backup']] as const;
const slug = (s: string) => s.toUpperCase().replace(/&/g, '_');
const sgn = (v: number, dp = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%`;
const cls = (v: number | null | undefined) => (v == null ? 'flat' : v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

export default function DeskApp() {
  const [desk, setDesk] = useState<DeskState | null>(null); const [tab, setTab] = useState<(typeof TABS)[number][0]>('follow');
  const [lite, setLite] = useState<Lite | null>(null); const [msg, setMsg] = useState<string | null>(null);
  const reload = () => setDesk(readDesk());
  useEffect(() => {
    reload(); const fromHash = () => { const h = location.hash.slice(1); if (TABS.some(([k]) => k === h)) setTab(h as never); }; fromHash();
    const on = () => reload(); window.addEventListener('storage', on); window.addEventListener(STORE_EVENT, on); window.addEventListener(CARDS_EVENT, on); window.addEventListener('hashchange', fromHash);
    fetch('/data/screen-lite.json').then((r) => r.json()).then(setLite).catch(() => setLite(null));
    return () => { window.removeEventListener('storage', on); window.removeEventListener(STORE_EVENT, on); window.removeEventListener(CARDS_EVENT, on); window.removeEventListener('hashchange', fromHash); };
  }, []);
  const by = useMemo(() => new Map((lite?.rows ?? []).map((r) => [r[0], r] as const)), [lite]);
  const save = (next: DeskState, which: Parameters<typeof writeDesk>[1], ok: string) => { const failed = writeDesk(next, which); setMsg(failed.length ? 'This browser did not keep the change: storage is blocked or full. Export a backup before clearing anything.' : ok); reload(); };
  if (!desk) return <div className="panel pad" aria-busy="true"><p className="asof">Reading your desk.</p></div>;
  const due = desk.journal.filter((e) => reviewDue(e, today()));
  const remind = backupReminder(desk, readLastExport());
  return (
    <div className="desk">
      <div className="desk-tabs" role="tablist" aria-label="My Desk">
        {TABS.map(([k, l]) => { const n = k === 'follow' ? desk.watchlist.length : k === 'notes' ? desk.cards.length : k === 'journal' ? desk.journal.length : k === 'checks' ? desk.conditions.length : null; return <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); history.replaceState(null, '', `#${k}`); }}>{l}{n != null && <span className="cnt">{n}</span>}{k === 'journal' && due.length > 0 && <span className="due">{due.length} due</span>}</button>; })}
      </div>
      {msg && <p className="desk-msg" role="status">{msg}</p>}
      {remind && tab !== 'backup' && <p className="desk-msg">{remind === 'never' ? 'Nothing on this desk has been backed up yet.' : 'Your last backup is over two weeks old.'} <button type="button" className="linkbtn" onClick={() => setTab('backup')}>Make a backup</button></p>}
      {tab === 'follow' && <Following desk={desk} by={by} asOf={lite?.as_of ?? null} onSave={save} />}
      {tab === 'notes' && <Notes desk={desk} by={by} onSave={save} />}
      {tab === 'journal' && <Journal desk={desk} by={by} onSave={save} />}
      {tab === 'checks' && <Checks desk={desk} onSave={save} />}
      {tab === 'backup' && <Backup desk={desk} onRestored={() => { setMsg(null); reload(); }} />}
    </div>
  );
}

type SaveFn = (next: DeskState, which: Parameters<typeof writeDesk>[1], ok: string) => void;
type By = Map<string, Lite['rows'][number]>;

function Following({ desk, by, asOf, onSave }: { desk: DeskState; by: By; asOf: string | null; onSave: SaveFn }) {
  if (!desk.watchlist.length) return <div className="panel pad empty"><p>Follow a company from its page and it appears here with its day, beside your notes and decisions.</p><a className="btn" href="/screen/">Find companies to follow</a></div>;
  return (
    <section className="panel" aria-label="Following">
      <header><h2 className="t-heading">Following</h2><span className="asof">{asOf ? `Close of ${asOf}` : ''}</span></header>
      <ul className="rows" role="list">{desk.watchlist.map((s) => { const r = by.get(s); return <li key={s} className="frow"><a href={`/company/${slug(s)}/`}><b>{s}</b><small>{r ? r[1] : 'Not in today’s screen'}</small></a><span className="num">{r?.[4] != null ? `₹${r[4].toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}</span><span className={`num ${cls(r?.[5])}`}>{r?.[5] != null ? sgn(r[5]) : '—'}</span><button type="button" className="linkbtn" onClick={() => onSave({ ...desk, watchlist: desk.watchlist.filter((x) => x !== s) }, ['watchlist'], `Stopped following ${s}.`)} aria-label={`Stop following ${s}`}>Remove</button></li>; })}</ul>
    </section>
  );
}

function Notes({ desk, by, onSave }: { desk: DeskState; by: By; onSave: SaveFn }) {
  const [sym, setSym] = useState(''); const [q, setQ] = useState(''); const [note, setNote] = useState(''); const [rev, setRev] = useState(''); const [err, setErr] = useState<string | null>(null);
  const add = () => {
    const s = sym.trim().toUpperCase(); if (!/^[A-Z0-9&-]{1,20}$/.test(s)) return setErr('Name a company by its NSE symbol.');
    if (note.trim().length < 3 && q.trim().length < 3) return setErr('Write the question or the note.');
    if (rev && !/^\d{4}-\d{2}-\d{2}$/.test(rev)) return setErr('The review date must be a real date, or left empty.');
    const r = by.get(s);
    const card: ResearchCard = buildCard({ companies: [{ sym: s, name: r ? r[1] : null, price: r?.[4] ?? null, priceAsOf: null }], question: q.trim() || null, note: note.trim() || null, decision: rev ? { thesis: null, against: null, unknowns: null, reviewOn: rev, reviewWhen: null } : null });
    onSave({ ...desk, cards: [card, ...desk.cards] }, ['cards'], `Note saved for ${s}.`); setSym(''); setQ(''); setNote(''); setRev(''); setErr(null);
  };
  return (
    <div className="desk-two">
      <form className="panel pad dform" onSubmit={(e) => { e.preventDefault(); add(); }} aria-labelledby="nn-h">
        <h2 id="nn-h" className="t-heading">A new note</h2>
        <label>Company symbol<input className="input" value={sym} onChange={(e) => setSym(e.target.value)} autoComplete="off" /></label>
        <label>Question<input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do you want to find out?" /></label>
        <label>Note<textarea className="input" rows={4} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <label>Look again on (optional)<input className="input" type="date" value={rev} onChange={(e) => setRev(e.target.value)} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn dark" type="submit">Save note</button>
      </form>
      <section className="panel" aria-label="Notes">
        <header><h2 className="t-heading">Notes</h2><span className="asof">Newest first</span></header>
        {!desk.cards.length ? <p className="pad asof">No notes yet. A note can be a question to answer, what would change your mind, or a date to look again.</p> :
          <ul className="rows" role="list">{desk.cards.map((c) => <li key={c.id} className="nrow"><div><b>{c.companies.map((x) => x.sym).join(', ')}</b>{c.question && <p className="nq">{c.question}</p>}{c.note && <p className="nt">{c.note}</p>}<p className="asof">Saved {c.createdAt.slice(0, 10)}{c.decision?.reviewOn ? `; look again on ${c.decision.reviewOn}` : ''}</p></div><button type="button" className="linkbtn" onClick={() => { if (confirm('Delete this note? It cannot be undone unless it is in a backup.')) onSave({ ...desk, cards: desk.cards.filter((x) => x.id !== c.id) }, ['cards'], 'Note deleted.'); }}>Delete</button></li>)}</ul>}
      </section>
    </div>
  );
}

function Journal({ desk, by, onSave }: { desk: DeskState; by: By; onSave: SaveFn }) {
  const [f, setF] = useState({ date: today(), sym: '', action: 'watching', why: '', price: '', stop: '', target: '', wrong: '', reviewBy: '' }); const [err, setErr] = useState<string | null>(null);
  const [lessonFor, setLessonFor] = useState<string | null>(null); const lessonRef = useRef<HTMLTextAreaElement>(null);
  const add = () => { const r = makeEntry(f, `j-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`); if ('error' in r) return setErr(r.error); onSave({ ...desk, journal: [r.entry, ...desk.journal] }, ['journal'], `Decision on ${r.entry.sym} recorded.`); setF({ ...f, sym: '', why: '', price: '', stop: '', target: '', wrong: '', reviewBy: '' }); setErr(null); };
  const setLesson = (e: JournalEntry, lesson: string) => onSave({ ...desk, journal: desk.journal.map((x) => (x.id === e.id ? { ...x, lesson: lesson.trim().slice(0, 2000), updatedAt: new Date().toISOString() } : x)) }, ['journal'], 'Lesson saved.');
  const field = (k: keyof typeof f, label: string, type = 'text') => <label>{label}<input className="input" type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (
    <div className="desk-two">
      <form className="panel pad dform" onSubmit={(e) => { e.preventDefault(); add(); }} aria-labelledby="jn-h">
        <h2 id="jn-h" className="t-heading">Record a decision</h2>
        <div className="frow2">{field('date', 'Date', 'date')}{field('sym', 'Company symbol')}</div>
        <fieldset className="seg-f"><legend>What you did</legend>{(['took', 'skipped', 'watching'] as const).map((a) => <label key={a}><input type="radio" name="act" checked={f.action === a} onChange={() => setF({ ...f, action: a })} />{a === 'took' ? 'Took it' : a === 'skipped' ? 'Skipped it' : 'Watching'}</label>)}</fieldset>
        <label>Why, in one sentence<textarea className="input" rows={3} value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} /></label>
        <div className="frow3">{field('price', 'Price ₹')}{field('stop', 'Stop ₹')}{field('target', 'Target ₹')}</div>
        <label>What would make it wrong (optional)<input className="input" value={f.wrong} onChange={(e) => setF({ ...f, wrong: e.target.value })} /></label>
        {field('reviewBy', 'Look again on (optional)', 'date')}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn dark" type="submit">Record decision</button>
        <p className="asof">This journal records long ideas. It compares each decision with today’s close only; it cannot know whether a stop or target was touched in between.</p>
      </form>
      <section className="panel" aria-label="Decisions on record">
        <header><h2 className="t-heading">Decisions on record</h2><span className="asof">{desk.journal.length} kept</span></header>
        {!desk.journal.length ? <p className="pad asof">No decisions yet. Writing down why, before the price moves, is the part worth keeping.</p> :
          <ul className="rows" role="list">{desk.journal.map((e) => { const r = by.get(e.sym); const o = outcome(e, r?.[4] ?? null); const isDue = reviewDue(e, today()); return (
            <li key={e.id} className="jrow"><div>
              <p><b>{e.sym}</b> <span className="tag">{e.action}</span> <span className="asof">{e.date}</span>{isDue && <span className="due">review due</span>}</p>
              <p className="nt">{e.why}</p>{e.wrong && <p className="asof">Wrong if: {e.wrong}</p>}
              {o.movePct != null && <p className={`num ${cls(o.movePct)}`}>{sgn(o.movePct)} since the decision, at today’s close{o.state === 'below-stop' ? '; below the stop' : o.state === 'above-target' ? '; above the target' : ''}</p>}
              {e.lesson ? <p className="lesson"><b>Lesson:</b> {e.lesson}</p> : isDue && (lessonFor === e.id
                ? <div className="dform"><label>What did you learn?<textarea ref={lessonRef} className="input" rows={3} /></label><button type="button" className="btn" onClick={() => { const t = lessonRef.current?.value ?? ''; if (t.trim().length > 2) { setLesson(e, t); setLessonFor(null); } }}>Save lesson</button></div>
                : <button type="button" className="linkbtn" onClick={() => setLessonFor(e.id)}>Write the lesson</button>)}
            </div></li>); })}</ul>}
      </section>
    </div>
  );
}

function Checks({ desk, onSave }: { desk: DeskState; onSave: SaveFn }) {
  const [raw, setRaw] = useState(''); const [err, setErr] = useState<string | null>(null); const [rows, setRows] = useState<unknown[] | null>(null); const [failed, setFailed] = useState(false);
  useEffect(() => { if (desk.conditions.length) fetch('/data/screen.json').then((r) => r.json()).then((j) => setRows(j.rows)).catch(() => setFailed(true)); }, [desk.conditions.length]);
  const add = () => { const c = parseCondition(raw); if ('message' in c) return setErr(c.message); onSave({ ...desk, conditions: [...desk.conditions, c.raw] }, ['conditions'], 'Checkpoint saved.'); setRaw(''); setErr(null); };
  return (
    <div className="desk-two">
      <form className="panel pad dform" onSubmit={(e) => { e.preventDefault(); add(); }} aria-labelledby="ck-h">
        <h2 id="ck-h" className="t-heading">A new checkpoint</h2>
        <label>Condition<input className="input" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="TCS: rsi < 30, or roce < 15 for every name you follow" /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn dark" type="submit">Save checkpoint</button>
        <p className="asof">Checked against the latest screen each time you open the Desk. There are no notifications: with no account there is nothing to send them from.</p>
      </form>
      <section className="panel" aria-label="Checkpoints">
        <header><h2 className="t-heading">Checkpoints</h2></header>
        {!desk.conditions.length ? <p className="pad asof">No checkpoints yet.</p> : failed ? <p className="pad">The latest screen could not be loaded, so the checkpoints were not checked.</p> :
          <ul className="rows" role="list">{desk.conditions.map((s) => { const c = parseCondition(s); const res = rows && !('message' in c) ? check(c, rows as never, desk.watchlist) : null; return (
            <li key={s} className="nrow"><div><b>{s}</b>{!res ? <p className="asof">Checking.</p> : !res.length ? <p className="asof">No company to check: follow some, or name one before the colon.</p> : <ul className="ck" role="list">{res.map((x) => <li key={x.sym}><span>{x.sym}</span><span className={x.met === true ? 'up' : x.met === false ? 'flat' : 'asof'}>{x.met === true ? 'met' : x.met === false ? 'not met' : x.why}</span></li>)}</ul>}</div>
              <button type="button" className="linkbtn" onClick={() => onSave({ ...desk, conditions: desk.conditions.filter((x) => x !== s) }, ['conditions'], 'Checkpoint removed.')}>Remove</button></li>); })}</ul>}
      </section>
    </div>
  );
}

function Backup({ desk, onRestored }: { desk: DeskState; onRestored: () => void }) {
  const [result, setResult] = useState<DeskRestoreResult | null>(null); const [last, setLast] = useState(readLastExport());
  const [busy, setBusy] = useState(false); const importing = useRef(false);
  const exp = () => { downloadText(`alpha-desk-${today()}.json`, serializeBackup(desk)); setLast(markExported()); };
  const imp = async (file: File) => {
    if (importing.current) return;
    importing.current = true; setBusy(true); setResult(null);
    try {
      let text: string;
      try { text = await file.text(); }
      catch { setResult({ kind: 'invalid', heading: 'Backup file could not be read', lines: ['No data was imported. Choose the same file again or check that you can open it.'] }); return; }
      setResult(restoreDeskFile(text)); onRestored();
    } finally { importing.current = false; setBusy(false); }
  };
  return (
    <div className="desk-two">
      <section className="panel pad dform" aria-labelledby="bk-h">
        <h2 id="bk-h" className="t-heading">One file for everything here</h2>
        <p>Followed companies, notes, decisions, checkpoints, saved screens and review snapshots, in one file you keep. Nothing leaves this browser unless you download it.</p>
        <button type="button" className="btn dark" onClick={exp} disabled={busy}>Download a backup</button>
        <p className="asof">{last ? `Last backup ${last.slice(0, 10)}.` : 'No backup made from this browser yet.'}</p>
      </section>
      <section className="panel pad dform" aria-labelledby="im-h">
        <h2 id="im-h" className="t-heading">Bring a backup in</h2>
        <p>Any file Alpha exported: a backup, a research library, one note or a journal. Import merges the file with what is already in this browser. It does not delete any collections or add a verified item twice.</p>
        <label className="btn">Choose a file<input className="sr" type="file" accept="application/json,.json" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) imp(f); e.target.value = ''; }} /></label>
        {busy && <p className="asof" role="status">Reading the backup and checking what the browser saves…</p>}
        {result && <div aria-label="Backup import result" role={result.kind === 'invalid' || result.kind === 'blocked' || result.kind === 'partial' ? 'alert' : 'status'}>
          <p className="desk-msg"><strong>{result.heading}</strong></p>
          {result.lines.length > 0 && <ul className="report">{result.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        </div>}
        <p className="asof">Kept under: {Object.values(DESK_KEYS).join(', ')}.</p>
      </section>
    </div>
  );
}

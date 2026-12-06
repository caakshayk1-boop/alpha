import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

/** Search every company by name or symbol. The list (/universe.json, about 70 KB) loads only when search first opens. "/" opens it;
 *  arrows move; Enter opens the company; Escape closes. A real dialog: focus moves in, is held, and returns to the button.
 *  Verbs (widget revival item 22): the palette also does, not only goes — each verb performs an action the site
 *  already offers (a page worth naming as an instruction, or the Desk's own backup flow), and a verb whose
 *  `requires` selector matches nothing on this page is never offered: no dead menu items. */
type Row = [string, string, string, number | null, number | null];
const slug = (s: string) => s.toUpperCase().replace(/&/g, '_');
type Verb = { label: string; hint: string; href?: string; action?: string; requires?: string };
const VERBS: Verb[] = [
  { label: 'Go to the screen', hint: 'Every company, ranked', href: '/screen/' },
  { label: 'Open the board', hint: 'The top of the screen, as cards', href: '/board/' },
  { label: 'Open the heat map', hint: 'The whole market, one map', href: '/map/' },
  { label: 'Back up this Desk', hint: 'Opens the Desk’s Backup tab', action: 'alpha:desk-backup', requires: '[data-desk-app]' },
];
export default function Search({ variant = 'header', count, shortcut = true, staticTrigger = false }: { variant?: 'header' | 'cover'; count?: number; shortcut?: boolean; staticTrigger?: boolean }) {
  const [open, setOpen] = useState(false); const [rows, setRows] = useState<Row[] | null>(null); const [q, setQ] = useState(''); const [i, setI] = useState(0); const [err, setErr] = useState(false);
  // The main page mounts both variants as separate islands. Namespace each accessibility target.
  const prefix = `alpha-search-${variant}`;
  const optionId = (symbol: string) => `${prefix}-option-${symbol}`;
  const btn = useRef<HTMLButtonElement>(null); const input = useRef<HTMLInputElement>(null); const dlg = useRef<HTMLDialogElement>(null);
  /* The masthead trigger is server-rendered static HTML (Shell.astro) so the header's search box is
     final at first paint — an island-rendered button only reaches its box when the island hydrates,
     and that late binding moved the masthead (measured CLS, header-stack pass, 5 Dec 2026). With
     staticTrigger this island renders only the dialog and opens it for the static button's clicks. */
  const trigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!staticTrigger) return;
    const onClick = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest?.('[data-alpha-search-open]');
      if (t) { trigger.current = t as HTMLElement; setOpen(true); }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [staticTrigger]);
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (variant !== 'header' || !shortcut) return; const cmdk = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'; const slash = e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable; if (cmdk || slash) { e.preventDefault(); setOpen((v) => !v || slash); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [variant,shortcut]);
  useEffect(() => {
    const d = dlg.current; if (!d) return;
    if (open && !d.open) { d.showModal(); window.setTimeout(() => input.current?.focus(), 0); }
    if (!open && d.open) { d.close(); (btn.current ?? trigger.current)?.focus(); }
  }, [open]);
  useEffect(() => {
    if (!open || rows) return;
    const request = new AbortController();
    const timeout = window.setTimeout(() => { setErr(true); request.abort(); }, 10000);
    setErr(false);
    fetch('/universe.json', { signal: request.signal })
      .then(r => { if (!r.ok) throw new Error('Company list unavailable'); return r.json(); })
      .then(j => {
        if (!Array.isArray(j?.rows)) throw new Error('Missing company list');
        const valid = j.rows.filter((row: unknown): row is Row => Array.isArray(row) &&
          typeof row[0] === 'string' && /^[A-Z0-9&-]{1,20}$/.test(row[0]) &&
          typeof row[1] === 'string' && typeof row[2] === 'string');
        if (!valid.length) throw new Error('Empty company list');
        if (!request.signal.aborted) setRows(valid);
      })
      .catch(() => { if (!request.signal.aborted) setErr(true); })
      .finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); request.abort(); };
  }, [open, rows]);
  const hits = useMemo(() => {
    if (!rows) return []; const t = q.trim().toLowerCase(); if (!t) return rows.slice(0, 8);
    const sym = rows.filter((r) => r[0].toLowerCase().startsWith(t)); const name = rows.filter((r) => !r[0].toLowerCase().startsWith(t) && r[2].toLowerCase().includes(t));
    return [...sym, ...name].slice(0, 8);
  }, [rows, q]);
  /* Which verbs this page can actually perform (the `requires` filter) is a DOM question,
     so it cannot be answered during render: on the server there is no document, the
     Desk verb is excluded, and on /desk/ the client's first render included it — a
     hydration mismatch (React #418) on every Desk load. Start from the server-safe set
     (verbs without a requirement) and let the effect admit the rest once the DOM exists. */
  const [pageVerbs, setPageVerbs] = useState<Verb[]>(() => VERBS.filter((v) => !v.requires));
  useEffect(() => { setPageVerbs(VERBS.filter((v) => !v.requires || !!document.querySelector(v.requires))); }, []);
  const verbHits = useMemo(() => {
    const t = q.trim().toLowerCase();
    return pageVerbs.filter((v) => (!t || v.label.toLowerCase().includes(t) || v.hint.toLowerCase().includes(t)));
  }, [q, open, pageVerbs]);
  /* One keyboard list: the verbs first, then the companies. The index walks both. */
  const total = verbHits.length + hits.length;
  const runVerb = (v: Verb) => {
    if (v.href) { window.location.href = v.href; return; }
    if (v.action) { setOpen(false); window.dispatchEvent(new CustomEvent('family:palette-action', { detail: v.action })); }
  };
  const activate = (n: number) => {
    if (n < verbHits.length) runVerb(verbHits[n]);
    else if (hits[n - verbHits.length]) go(hits[n - verbHits.length]);
  };
  /* The Pages group is the door map (playbook §8, adopted 6 Dec 2026): the six doors in order, each
     door's landing first, then its pages. A query matches a page's own name or its door's name. */
  const PAGES: { door: string; label: string; href: string }[] = [
    { door: 'Today', label: 'Today', href: '/' }, { door: 'Today', label: 'Markets', href: '/markets/' },
    { door: 'Today', label: 'Brief', href: '/brief/' }, { door: 'Today', label: 'News', href: '/news/' },
    { door: 'Explore', label: 'Explore', href: '/research/' }, { door: 'Explore', label: 'Screen', href: '/screen/' },
    { door: 'Explore', label: 'Board', href: '/board/' }, { door: 'Explore', label: 'Heat map', href: '/map/' },
    { door: 'Workspace', label: 'Desk', href: '/desk/' }, { door: 'Workspace', label: 'Compare', href: '/compare/' },
    { door: 'Workspace', label: 'Tools', href: '/tools/' },
    { door: 'Review', label: 'Review', href: '/review/' },
    { door: 'Method', label: 'Method and sources', href: '/about/' }, { door: 'Method', label: 'Data status', href: '/status/' },
    { door: 'Pro', label: 'Alpha Pro', href: '/pro/' },
  ];
  const DOORS = ['Today', 'Explore', 'Workspace', 'Review', 'Method', 'Pro'];
  const pageHits = useMemo(() => { const t = q.trim().toLowerCase(); return t ? PAGES.filter((p) => p.label.toLowerCase().includes(t) || p.door.toLowerCase().includes(t)) : PAGES; }, [q]);
  useEffect(() => setI(0), [q]);
  const go = (r: Row) => { window.location.href = `/company/${slug(r[0])}/`; };
  return (
    <>
      {!staticTrigger && (
      <button ref={btn} type="button" className={variant === 'cover' ? 'cover-search' : 'search-open'} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-controls={`${prefix}-dialog`} aria-keyshortcuts={variant === 'header' ? '/' : undefined}>
        <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <span className={variant === 'cover' ? undefined : 'search-open-label'}>{variant === 'cover' ? `Search ${count ? count.toLocaleString('en-IN') + ' ' : ''}companies by name or symbol` : 'Search companies…'}</span>
        {variant === 'cover' ? <kbd aria-hidden="true">/</kbd> : <kbd aria-hidden="true">⌘K</kbd>}
      </button>
      )}
      <dialog id={`${prefix}-dialog`} ref={dlg} className="search-dlg" aria-label="Search companies" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dlg.current) setOpen(false); }}>
        <div className="search-box">
          <div className="search-input">
            <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <label className="sr" htmlFor={`${prefix}-input`}>Search companies</label>
            <input id={`${prefix}-input`} ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies…" autoComplete="off" role="combobox" aria-expanded="true" aria-controls={`${prefix}-list`} aria-activedescendant={i < verbHits.length ? `${prefix}-verb-${i}` : hits[i - verbHits.length] ? optionId(hits[i - verbHits.length][0]) : undefined}
              onKeyDown={(e) => { if (total && e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, total - 1)); } else if (total && e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); } else if (e.key === 'Enter' && total) { e.preventDefault(); activate(i); } }} />
          </div>
          {verbHits.length > 0 && <div className="search-pages"><p className="search-group">Actions</p>{verbHits.map((v, k) => v.href
            ? <a key={v.label} id={`${prefix}-verb-${k}`} href={v.href} aria-selected={k === i} onMouseEnter={() => setI(k)}>{v.label}<small>{v.hint}</small></a>
            : <button key={v.label} id={`${prefix}-verb-${k}`} type="button" className="search-verb" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => runVerb(v)}>{v.label}<small>{v.hint}</small></button>)}</div>}
          {pageHits.length > 0 && <div className="search-pages">{DOORS.map((d) => { const ps = pageHits.filter((p) => p.door === d); return ps.length ? <Fragment key={d}><p className="search-group">{d}</p>{ps.map((p) => <a key={p.href} href={p.href}>{p.label}</a>)}</Fragment> : null; })}</div>}
          {rows && <p className="search-list-label">Companies</p>}
          <ul id={`${prefix}-list`} role="listbox" className="search-list" aria-label="Companies">
            {err && <li className="search-msg">The company list could not be loaded. Check the connection and open search again.</li>}
            {!err && !rows && <li className="search-msg">Loading companies.</li>}
            {rows && !hits.length && <li className="search-msg">No company matches “{q}”.</li>}
            {hits.map((r, k) => <li key={r[0]} id={optionId(r[0])} role="option" aria-selected={verbHits.length + k === i} onMouseEnter={() => setI(verbHits.length + k)} onClick={() => go(r)}><b>{r[0]}</b><span>{r[2]}</span><small>{r[1]}</small></li>)}
          </ul>
          <p className="search-foot asof">Enter opens the highlighted row. Escape closes.</p>
        </div>
      </dialog>
    </>
  );
}

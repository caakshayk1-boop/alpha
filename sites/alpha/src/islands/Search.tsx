import { useEffect, useMemo, useRef, useState } from 'react';

/** Search every company by name or symbol. The list (/universe.json, about 70 KB) loads only when search first opens. "/" opens it;
 *  arrows move; Enter opens the company; Escape closes. A real dialog: focus moves in, is held, and returns to the button. */
type Row = [string, string, string, number | null, number | null];
const slug = (s: string) => s.toUpperCase().replace(/&/g, '_');
export default function Search({ variant = 'header', count, shortcut = true }: { variant?: 'header' | 'cover'; count?: number; shortcut?: boolean }) {
  const [open, setOpen] = useState(false); const [rows, setRows] = useState<Row[] | null>(null); const [q, setQ] = useState(''); const [i, setI] = useState(0); const [err, setErr] = useState(false);
  // The main page mounts both variants as separate islands. Namespace each accessibility target.
  const prefix = `alpha-search-${variant}`;
  const optionId = (symbol: string) => `${prefix}-option-${symbol}`;
  const btn = useRef<HTMLButtonElement>(null); const input = useRef<HTMLInputElement>(null); const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable && variant === 'header' && shortcut) { e.preventDefault(); setOpen(true); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [variant,shortcut]);
  useEffect(() => {
    const d = dlg.current; if (!d) return;
    if (open && !d.open) { d.showModal(); window.setTimeout(() => input.current?.focus(), 0); }
    if (!open && d.open) { d.close(); btn.current?.focus(); }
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
  useEffect(() => setI(0), [q]);
  const go = (r: Row) => { window.location.href = `/company/${slug(r[0])}/`; };
  return (
    <>
      <button ref={btn} type="button" className={variant === 'cover' ? 'cover-search' : 'btn'} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-controls={`${prefix}-dialog`} aria-keyshortcuts={variant === 'header' ? '/' : undefined}>
        <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <span>{variant === 'cover' ? `Search ${count ? count.toLocaleString('en-IN') + ' ' : ''}companies by name or symbol` : 'Search'}</span>
        {variant === 'cover' && <kbd aria-hidden="true">/</kbd>}
      </button>
      <dialog id={`${prefix}-dialog`} ref={dlg} className="search-dlg" aria-label="Search companies" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dlg.current) setOpen(false); }}>
        <div className="search-box">
          <label className="sr" htmlFor={`${prefix}-input`}>Company name or symbol</label>
          <input id={`${prefix}-input`} ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Company name or symbol" autoComplete="off" role="combobox" aria-expanded="true" aria-controls={`${prefix}-list`} aria-activedescendant={hits[i] ? optionId(hits[i][0]) : undefined}
            onKeyDown={(e) => { if (hits.length && e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, hits.length - 1)); } else if (hits.length && e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); } else if (e.key === 'Enter' && hits[i]) go(hits[i]); }} />
          <ul id={`${prefix}-list`} role="listbox" className="search-list">
            {err && <li className="search-msg">The company list could not be loaded. Check the connection and open search again.</li>}
            {!err && !rows && <li className="search-msg">Loading companies.</li>}
            {rows && !hits.length && <li className="search-msg">No company matches “{q}”.</li>}
            {hits.map((r, k) => <li key={r[0]} id={optionId(r[0])} role="option" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => go(r)}><b>{r[0]}</b><span>{r[2]}</span><small>{r[1]}</small></li>)}
          </ul>
          <p className="search-foot asof">Enter opens the company. Escape closes.</p>
        </div>
      </dialog>
    </>
  );
}

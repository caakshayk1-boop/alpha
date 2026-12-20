import { useEffect, useRef, useState } from 'react';

const topics = { trend: 'Trend', peers: 'Peers', risk: 'Risk' };
type Topic = keyof typeof topics;
type Answer = { source: 'workers-ai' | 'metrics'; kind?: 'written'; date: string; lines: string[] };

function Star() {
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M10 3Q10 12 1 13Q10 13 10 22Q11 13 20 13Q11 12 10 3ZM19 1V8M15.5 4.5H22.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"/>
  </svg>;
}

/** On demand only. A new ticker or a new question cancels any older request. */
export function Research({ sym, compact = false }: { sym: string; compact?: boolean }) {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [answer, setAnswer] = useState<Answer | string | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), [sym]);
  async function ask(q: Topic) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setTopic(q);
    setAnswer(null);
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch('/api/research-brief?' + new URLSearchParams({s: sym, q}), {
        credentials: 'omit', signal: controller.signal, referrerPolicy: 'no-referrer'
      });
      if (res.status === 404) {
        if (request.current === controller) setAnswer('No research for this company in the current edition.');
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data.s !== sym || data.q !== q || !Array.isArray(data.lines) || !data.lines.length) throw new Error();
      if (request.current === controller) setAnswer(data);
    } catch {
      if (request.current === controller) setAnswer('Research is unavailable. Tap a topic to retry.');
    } finally { clearTimeout(timeout); }
  }
  return <div className={compact ? 'research-inline' : 'research-box'}>
    {!compact && <b className="desk-label"><Star/> AI research · {sym}</b>}
    <div className="research-choices" role="group" aria-label={'Research ' + sym}>
      {(Object.keys(topics) as Topic[]).map(q =>
        <button type="button" key={q} aria-pressed={topic === q} onClick={() => ask(q)}>{topics[q]}</button>)}
    </div>
    <div className="research-result" aria-live="polite" aria-atomic="true">
      {topic && (typeof answer === 'string' ? <p>{answer}</p> : !answer ? <p>Checking {sym}…</p> : <>
        <p><b>{sym}</b> · {answer.kind === 'written' ? 'Written by AI from these figures, every number checked' : answer.source === 'workers-ai' ? 'AI-ranked facts' : 'Published metrics'} · Radar · <time dateTime={answer.date}>{answer.date}</time></p>
        {answer.kind === 'written' ? <p className="research-note">{answer.lines[0]}</p> : <ul>{answer.lines.map(line => <li key={line}>{line}</li>)}</ul>}
      </>)}
    </div>
  </div>;
}

/** Keep a chosen symbol stable when quotes change. No personal list is sent to the API. */
export function Desk({ names, summary, open }: { names: string[]; summary: string; open: (sym: string) => void }) {
  const [choice, setChoice] = useState('');
  const [expanded, setExpanded] = useState(false);
  const options = [...new Set(names.filter(s => /^[A-Z0-9&-]{1,20}$/.test(s)))];
  const sym = options.includes(choice) ? choice : options[0];
  if (!sym) return null;
  return <div className="desk-card">
    <button type="button" className="desk-head" aria-expanded={expanded} onClick={() => { setChoice(sym); setExpanded(!expanded); }}>
      <span className="desk-star"><Star/></span>
      <span><b>AI research</b><small>{summary}</small></span>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </button>
    {expanded && <div className="desk-open">
      <div className="desk-pick">
        <select value={sym} aria-label="Research company" onChange={e => setChoice(e.target.value)}>
          {options.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <button type="button" onClick={() => open(sym)}>View details →</button>
      </div>
      <Research sym={sym} key={sym} compact />
    </div>}
  </div>;
}

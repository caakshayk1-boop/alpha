import { useEffect, useRef, useState, type ReactNode } from 'react';
import './smart-stack.css';

/* The smart stack (23 Dec 2026): what needs a look, one card at a time. A phone shows one card with the edge of the next, and
   a finger moves it; a wide column lays the cards side by side. The caller orders the cards by urgency. The order is fixed at
   the first full read, so a new quote never moves a card from under a finger. Every card names its source and date. */
export interface StackRow { key: string; label: string; note?: string; value?: string; tone?: string; onClick?: () => void }
export interface StackCard {
  id: string; title: string; count?: string; urgent?: boolean;
  lead?: ReactNode; rows?: StackRow[]; empty?: string; source: string;
  action?: { label: string; onClick?: () => void; href?: string };
}

export function SmartStack({ title, cards, ready = true }: { title: string; cards: StackCard[]; ready?: boolean }) {
  const track = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const order = useRef<string[]>([]);
  if (ready) for (const c of cards) if (!order.current.includes(c.id)) order.current.push(c.id);
  const rank = (id: string) => { const i = order.current.indexOf(id); return i < 0 ? 99 : i; };
  const list = ready ? [...cards].sort((a, b) => rank(a.id) - rank(b.id)) : cards;
  const n = list.length;
  /* A browser keeps the snapped card in view when cards are re-ordered, which opened the stack on its last card once quotes
     arrived. A new order is a new track, so it always opens on its first card. */
  const trackKey = list.map((c) => c.id).join(' ');

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const left = el.getBoundingClientRect().left;
      const slides = [...el.children] as HTMLElement[];
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      let best = 0, gap = Infinity;
      slides.forEach((s, i) => { const d = Math.abs(s.getBoundingClientRect().left - left); if (d < gap) { gap = d; best = i; } });
      setAt(end && el.scrollLeft > 4 ? slides.length - 1 : best);
    };
    read();
    const on = () => { frame ||= requestAnimationFrame(read); };
    el.addEventListener('scroll', on, { passive: true });
    return () => { el.removeEventListener('scroll', on); cancelAnimationFrame(frame); };
  }, [trackKey]);

  if (!n) return null;
  const go = (to: number) => {
    const el = track.current, slide = el?.children[to] as HTMLElement | undefined;
    if (!el || !slide) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: el.scrollLeft + slide.getBoundingClientRect().left - el.getBoundingClientRect().left, behavior: still ? 'auto' : 'smooth' });
  };
  return (
    <section className="smart-stack" aria-label={title}>
      <div className="sk-head">
        <h2>{title}</h2>
        {n > 1 && <div className="sk-nav">
          <span className="sk-dots" aria-hidden="true">{list.map((c, i) => <i key={c.id} data-on={i === at || undefined} data-urgent={c.urgent || undefined} />)}</span>
          <button type="button" aria-label="Previous card" disabled={at === 0} onClick={() => go(at - 1)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg></button>
          <button type="button" aria-label="Next card" disabled={at >= n - 1} onClick={() => go(at + 1)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></button>
        </div>}
      </div>
      <ul className="sk-track" key={trackKey} ref={track} role="list" tabIndex={0} aria-label={`${title}, ${n} cards`}>
        {list.map((c) => (
          <li key={c.id} className="card sk-card" data-urgent={c.urgent || undefined}>
            <div className="sk-top"><h3>{c.title}</h3>{c.count && <span>{c.count}</span>}</div>
            {c.lead && <div className="sk-lead">{c.lead}</div>}
            {c.rows?.length ? <ul className="sk-rows" role="list">{c.rows.map((r) => {
              const inner = <><span><b>{r.label}</b>{r.note && <small>{r.note}</small>}</span>{r.value && <strong data-tone={r.tone}>{r.value}</strong>}</>;
              return <li key={r.key}>{r.onClick ? <button type="button" onClick={r.onClick}>{inner}</button> : <div>{inner}</div>}</li>;
            })}</ul> : c.empty ? <p className="sk-empty">{c.empty}</p> : null}
            <div className="sk-foot"><small>{c.source}</small>{c.action && (c.action.href
              ? <a href={c.action.href}>{c.action.label}</a>
              : <button type="button" onClick={c.action.onClick}>{c.action.label}</button>)}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

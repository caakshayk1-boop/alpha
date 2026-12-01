'use client';
/** The hub band on Today (30 Nov 2026): Alpha is where research starts, and the three tools that own the rest sit side by side,
 *  each with what it is for, when to go there and how current its own data is. The words and links are in the first paint; only
 *  the data lines wait for /api/family and say "Checking" until then, never a state they have not read. Nothing moves. */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { FAMILY, HUB_USE, familyLine, rulebookLatest, tripwireLatest, type FamilyFeed, type FamilyLine, type HubFeed } from '@/lib/family';
import { companyHref } from '@/lib/slug';

function DataLine({ line }: { line: FamilyLine }) {
  return (
    <>
      <p className="fam-data" data-state={line.state}><span className="fam-dot" aria-hidden />{line.text}</p>
      {line.detail && <p className="fam-detail">{line.detail}</p>}
    </>
  );
}

/** What the tool published at its last run (/api/hub), in words; companies link to Alpha's own company page. */
function Latest({ id, hub }: { id: string; hub: HubFeed | null | 'failed' }) {
  const feed = hub === 'failed' ? null : hub;
  const failed = hub === 'failed';
  if (id === 'tripwire') {
    const t = failed ? { lines: ['Tripwire\'s latest could not be read just now.'], setups: [] } : tripwireLatest(feed?.tripwire);
    return (
      <div className="hub-latest"><p className="hub-k">Latest</p>{t.lines.map((l) => <p key={l}>{l}</p>)}
        {t.setups.length > 0 && <ul className="hub-syms">{t.setups.map((x) => <li key={x.sym}><Link href={companyHref(x.sym)}>{x.sym}</Link>{x.setup ? ` · ${x.setup}` : ''} · {x.status === 'open' ? 'open' : 'waiting'}</li>)}</ul>}
      </div>
    );
  }
  const lines = failed ? ['Rulebook\'s latest could not be read just now.'] : rulebookLatest(feed?.rulebook);
  return <div className="hub-latest"><p className="hub-k">Latest</p>{lines.map((l) => <p key={l}>{l}</p>)}</div>;
}

/** the edge light follows the pointer along a panel (alpha7.css); nothing happens on touch */
const spot = (e: React.PointerEvent<HTMLElement>) => { if (e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`); e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`); };

export function Family() {
  const [feed, setFeed] = useState<FamilyFeed | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [hub, setHub] = useState<HubFeed | null | 'failed'>(null);
  useEffect(() => {
    let live = true;
    setNow(new Date());
    fetch('/api/hub', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: HubFeed) => { if (live) setHub(j?.ok ? j : 'failed'); })
      .catch(() => { if (live) setHub('failed'); });
    fetch('/api/family', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: FamilyFeed) => { if (live) { if (j?.ok && Array.isArray(j.products)) setFeed(j); else setFailed(true); } })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  const lineFor = (id: string): FamilyLine => {
    if (failed) return { state: 'unavailable', text: 'Data date could not be read just now', detail: '' };
    if (!feed) return { state: 'checking', text: 'Checking its data date', detail: '' };
    return familyLine(feed.products.find((p) => p.id === id), now ?? new Date(0));
  };
  const tools = FAMILY.filter((m) => m.id !== 'alpha');
  return (
    <section className="wrap hub" aria-labelledby="hub-h">
      <div className="hub-head">
        <h2 id="hub-h" className="hub-h">One desk, three tools</h2>
        <p className="hub-sub">Research starts here. When a question becomes a rule to test, a trigger to check or a company to file, the tool that owns it is one step away. Same method everywhere: published rules, a source on every figure, no buy or sell calls.</p>
      </div>
      <ul className="hub-grid">
        {tools.map((m) => (
          <li key={m.id} className="hub-tool" onPointerMove={spot}>
            <h3 className="hub-name">{m.name}</h3>
            <p className="hub-host">{m.host}</p>
            <p className="hub-what">{m.what}</p>
            <p className="hub-when"><b>Go there when</b> {HUB_USE[m.id as keyof typeof HUB_USE]}</p>
            {m.id !== 'apexpro' && <Latest id={m.id} hub={hub} />}
            <DataLine line={lineFor(m.id)} />
            <a className="hub-go" href={m.href}>Open {m.name}<span aria-hidden> ↗</span></a>
          </li>
        ))}
      </ul>
      <div className="hub-foot"><DataLine line={lineFor('alpha')} /><p className="hub-alpha">Alpha&apos;s own data · <Link className="link" href="/status/">How &ldquo;current&rdquo; is decided</Link></p></div>
    </section>
  );
}

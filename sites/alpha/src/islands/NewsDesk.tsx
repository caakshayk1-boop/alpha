import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {buildNewsDesk,checkedNewsRows,eventSnapshot,focusStories,isNewsCheckDue,newsCheckSnapshot,newsPeriod,type DeskCatchup,type DeskItem,type RawItem,type DeskEvent} from '../lib/news-desk.ts';

const published=(n:number)=>new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(n)+' IST';
async function read(path:string, options:RequestInit={}) {
  const r=await fetch(path,{...options,signal:AbortSignal.timeout(options.method==='POST'?21_000:12_000)});
  if(!r.ok)throw new Error('source unavailable');
  return r.json();
}
const modes=[['fresh','Last 24 hours'],['week','Last 7 days'],['all','All on file']] as const;
type Mode=typeof modes[number][0];

function LinkStory({item,focus=false}:{item:DeskItem;focus?:boolean}) {
  return <li className={focus?'newsdesk-focus-item':'newsdesk-story'}>
    <p className="asof">{item.topic} · {item.source} · <time dateTime={new Date(item.timestamp).toISOString()}>{published(item.timestamp)}</time></p>
    <h3 className="t-heading"><a href={item.link} target="_blank" rel="noopener noreferrer">{item.title}</a></h3>
    {item.cue&&<p className="newsdesk-cue"><b>Worth checking:</b> {item.cue}</p>}
    {(item.symbols.length>0||item.related.length>0)&&<p className="newsdesk-related">{item.symbols.map(s=><a key={s} href={`/company/${s.replaceAll('&','_')}/`}>{s}</a>)}{item.related.map(x=><a key={x.link} href={x.link} target="_blank" rel="noopener noreferrer">{x.source}</a>)}</p>}
  </li>;
}
export default function NewsDesk({initial,buildAt}:{initial:RawItem[];buildAt:number}) {
  const [now,setNow]=useState(buildAt),[wire,setWire]=useState<RawItem[]>(initial),[structured,setStructured]=useState<DeskEvent|null>(null);
  const [checked,setChecked]=useState(false),[busy,setBusy]=useState(false),[failed,setFailed]=useState<string[]>([]);
  const [onDemand,setOnDemand]=useState<DeskCatchup|null>(null),[checkNotice,setCheckNotice]=useState('');
  const [mode,setMode]=useState<Mode>('fresh'),[topic,setTopic]=useState(''),[q,setQ]=useState(''),[limit,setLimit]=useState(16);
  const running=useRef(false),latestScheduled=useRef<number|null>(null),nextOnDemand=useRef(0);
  const refresh=useCallback(async(explicit=false)=>{
    if(running.current)return;
    running.current=true;setNow(Date.now());setBusy(true);
    if(explicit)setCheckNotice('');
    try {
      const init:RequestInit=explicit?{cache:'no-cache'}:{};
      const results=await Promise.allSettled([read('/data/news.json',init),read('/data/news-events.json',init)]);
      const clock=Date.now(), missing=[];
      if(results[0].status==='fulfilled'&&Array.isArray(results[0].value))setWire(results[0].value);else missing.push('publisher wire');
      const e=results[1].status==='fulfilled'?eventSnapshot(results[1].value,clock):null;
      // Preserve a known good published snapshot if an interim response lacks its stamp or attempts to rewind it.
      const at=e?.at, prior=latestScheduled.current;
      const confirmed=e&&at!=null&&(prior==null||at>=prior)?e:null;
      if(confirmed&&at!=null){latestScheduled.current=at;setStructured(confirmed);}else missing.push('structured feed');
      setNow(clock);setFailed(missing);setChecked(true);
      if(!explicit)return;
      if(!confirmed){setCheckNotice('Could not verify the schedule. Showing the published stories already available.');return;}
      if(!isNewsCheckDue(confirmed,clock)){setCheckNotice('The scheduled feed was checked. No extra check was needed.');return;}
      if(clock<nextOnDemand.current){setCheckNotice('An extra check was just requested. Try again in a minute or two.');return;}
      nextOnDemand.current=clock+120_000;
      try {
        const answer=await read('/api/news/check',{method:'POST',credentials:'omit',headers:{'x-alpha-news-check':'1'}});
        const completed=Date.now();setNow(completed);
        if(answer?.ok===true&&answer.onDemand===false){setCheckNotice('The source says no extra check was needed.');return;}
        const result=newsCheckSnapshot(answer,completed);
        if(!result)throw new Error('invalid check');
        setOnDemand(prior=>prior&&prior.at>result.at?prior:result);
      } catch {
        setCheckNotice('The on-demand check is unavailable. Published stories are unchanged.');
      }
    } finally {setBusy(false);running.current=false;}
  },[]);
  useEffect(()=>{
    void refresh();
    const tick=()=>{const n=Date.now();setNow(n);if(!document.hidden)void refresh();};
    const id=window.setInterval(tick,5*60_000);
    document.addEventListener('visibilitychange',tick);
    return ()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',tick);};
  },[refresh]);
  const rows=useMemo(()=>buildNewsDesk(wire,structured,now),[wire,structured,now]);
  const focus=useMemo(()=>focusStories(rows,now),[rows,now]);
  const newRows=useMemo(()=>checkedNewsRows(onDemand,rows,now),[onDemand,rows,now]);
  const topics=[...new Set(rows.map(r=>r.topic))].sort();
  const term=q.trim().toLowerCase();
  const available=rows.filter(r=>(mode==='all'||(mode==='fresh'?newsPeriod(r,now)==='fresh':newsPeriod(r,now)!=='older'))&&(!topic||r.topic===topic)&&(!term||[r.title,r.source,...r.symbols,...r.related.map(x=>x.source)].some(t=>t.toLowerCase().includes(term))));
  return <div className="newsdesk">
    <p className="asof newsdesk-provenance" role="status">
      {rows.length>0?`Newest listed story: ${published(rows[0].timestamp)}.`:'No dated stories available.'}
      {structured?.at?` Last successful scheduled check: ${published(structured.at)}${isNewsCheckDue(structured,now)?' (overdue)':!structured.healthy?' (some sources unavailable)':''}.`:''}
      {failed.length?` Could not refresh the ${failed.join(' or ')}. Showing dated stories still available.`:!checked?' Showing the published snapshot while the feeds refresh.':''}
    </p>
    <section className="newsdesk-focus" aria-labelledby="news-focus"><h2 id="news-focus" className="t-heading">Worth a closer look</h2>
      <p>Recent events with a clear way to verify them. The check prompts are rules-based, not AI summaries or trading advice.</p>
      {focus.length?<ol className="newsdesk-list">{focus.map(item=><LinkStory key={item.id} item={item} focus/>)}</ol>:<p>No qualifying events from the last 24 hours. Older headlines stay in the wire.</p>}
    </section>
    <section aria-labelledby="news-wire"><div className="newsdesk-wire-head"><h2 id="news-wire" className="t-heading">The wire</h2><button type="button" className="btn" disabled={busy} onClick={()=>void refresh(true)}>{busy?'Checking…':'Check for new stories'}</button></div>
      <p className="asof" role="status" hidden={!checkNotice}>{checkNotice}</p>
      {onDemand&&<section className="newsdesk-focus" aria-labelledby="news-on-demand">
        <h3 id="news-on-demand" className="t-heading">On-demand market check</h3>
        <p className="asof" role="status">Tripwire market sources checked <time dateTime={new Date(onDemand.at).toISOString()}>{published(onDemand.at)}</time>. {onDemand.partial?'Some sources did not answer. ':''}This does not update the scheduled feed.</p>
        {newRows.length?<ol className="newsdesk-list">{newRows.map(item=><LinkStory key={item.id} item={item} focus/>)}</ol>:<p>No additional stories from the last 24 hours. Published stories are unchanged.</p>}
      </section>}
      <div className="newsdesk-modes" aria-label="Publication date">{modes.map(([id,label])=><button key={id} type="button" className="chip" aria-pressed={mode===id} onClick={()=>{setMode(id);setLimit(16);}}>{label}</button>)}</div>
      <div className="newsdesk-controls"><label>Search headline, source or ticker<input type="search" className="input" value={q} onChange={e=>{setQ(e.target.value);setLimit(16);}} /></label><label>Topic<select className="input" value={topic} onChange={e=>{setTopic(e.target.value);setLimit(16);}}><option value="">All topics</option>{topics.map(t=><option key={t}>{t}</option>)}</select></label></div>
      <p className="asof" role="status">{available.length} matching stories · newest first.</p>
      {available.length?<ol className="newsdesk-list">{available.slice(0,limit).map(item=><LinkStory key={item.id} item={item}/>)}</ol>:<p>No stories match. Try a wider date range or remove a filter.</p>}
      {available.length>limit&&<button type="button" className="btn" onClick={()=>setLimit(x=>x+16)}>Show more</button>}
    </section>
  </div>;
}

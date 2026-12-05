import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { companyHref, longDate, num, pct } from '../lib/format.ts';
import { COLOUR_BASES, DEFAULT_FILTERS, basisFigure, basisMoves, basisTone, filterHeat, heatMoves, heatTone, scopeHeatRows, usableMapQuote, PER_PAGE, type ColourBasis, type Filters, type HeatRow, type HeatBand, type HeatView, type Movement, type Source } from '../lib/heat-map.ts';
import { istTime, phaseNote, quoteStamp, subscribeHeatMap, type LiveState } from './live.ts';
import HeatControls from './HeatControls.tsx';
import { DEFAULT_MAP_VIEW, parseMapLocation, parseSavedMapView, SAVED_MAP_VIEW_KEY, stringifyMapView, type MapPreferences } from '../lib/heat-view.ts';
import HeatInspector, { INSPECTOR_ID } from './HeatInspector.tsx';
import HeatInsights from './HeatInsights.tsx';
import { sectorContext } from '../lib/heat-insights.ts';
import { clearPriceGlow, glowPrice } from '@askakshay/ui/nse-quotes';
import { saveVerified } from '@askakshay/ui/storage';
import { squarify, tileLabel } from '../lib/treemap.ts';

const moveWord = (n:number) => n>0 ? 'up' : n<0 ? 'down' : 'unchanged';
const time = (t:number|null) => t == null ? null : <time dateTime={new Date(t*1000).toISOString()}>{istTime(t)}</time>;
const dateWord = (asOf:string|null) => asOf ? longDate(asOf) : 'date unavailable';
const mapStateKey = 'alphaMap';


function MoveFigure({move, basis, format}: {move:number;basis:string|null;format?:(v:number)=>string}) {
  const el=useRef<HTMLSpanElement>(null);
  const prior=useRef<{basis:string|null;move:number;text:string}|null>(null);
  const text=format?format(move):pct(move,2);
  useEffect(()=>{
    const target=el.current;
    if(!target)return;
    if(!basis || prior.current?.basis!==basis)clearPriceGlow(target);
    else if(prior.current.text!==text)glowPrice(target,prior.current.move,move);
    prior.current={basis,move,text};
  },[basis,move,text]);
  return <span ref={el} data-heat-move>{text}</span>;
}

export default function HeatMap({rows, screened, asOf}:{rows:HeatRow[];screened:number;asOf:string|null}) {
  const [filters,setFilters]=useState<Filters>(DEFAULT_FILTERS), [source,setSource]=useState<Source>('auto');
  const [basis,setBasisState]=useState<ColourBasis>('change');
  const [feed,setFeed]=useState<{state:LiveState;now:number}|null>(null), [page,setPage]=useState(0), [view,setView]=useState<HeatView>('compact');
  const [selected,setSelected]=useState<string|null>(null), [restored,setRestored]=useState(false);
  const opener=useRef<HTMLElement|null>(null), resultsTitle=useRef<HTMLHeadingElement>(null), returnFocus=useRef(false);
  const [hasSaved,setHasSaved]=useState(false), [savedStatus,setSavedStatus]=useState('');
  const [wrapW,setWrapW]=useState(0);
  const resultsRef=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const el=resultsRef.current; if(!el) return;
    const ro=new ResizeObserver(entries=>{ const w=entries[0]?.contentRect.width ?? 0; if(w) setWrapW(w); });
    ro.observe(el); return ()=>ro.disconnect();
  },[]);
  const bySymbol=useMemo(()=>new Map(rows.map(row=>[row[0],row])),[rows]);
  const sectors=useMemo(()=>[...new Set(rows.map(r=>r[2]))].sort(),[rows]);
  const applyView=({filters,source,view}:MapPreferences, page=0)=>{
    setFilters(filters);setSource(source);setView(view);setPage(page);
    if(source==='close'||source==='week')setFeed(null);
  };
  useEffect(()=>{
    const entry=parseMapLocation(window.location.search,window.history.state?.[mapStateKey],sectors);
    let saved:MapPreferences|null=null;
    try { saved=parseSavedMapView(window.localStorage.getItem(SAVED_MAP_VIEW_KEY),sectors); }
    catch { /* The map works without storage. */ }
    setHasSaved(!!saved);
    if(entry){
      applyView(entry.prefs,entry.page);
      setSelected(typeof entry.selected==='string'&&bySymbol.has(entry.selected)?entry.selected:null);
    }else if(saved)applyView(saved);
    setRestored(true);
    const storageChanged=(e:StorageEvent)=>{
      if(e.key===SAVED_MAP_VIEW_KEY||e.key===null){
        setHasSaved(!!parseSavedMapView(e.newValue,sectors));
        setSavedStatus('');
      }
    };
    window.addEventListener('storage',storageChanged);
    return ()=>window.removeEventListener('storage',storageChanged);
  },[bySymbol,sectors]);
  useEffect(()=>{
    if(!restored)return;
    const history=window.history;
    try { history.replaceState({...history.state,[mapStateKey]:{search:window.location.search,filters,source,view,page,selected}},''); }
    catch { /* Optional: the inspector still works if the browser disallows history updates. */ }
  },[restored,filters,source,view,page,selected]);
  const saveView=()=>{
    if (saveVerified(SAVED_MAP_VIEW_KEY, stringifyMapView({filters,source,view}), window.localStorage)) {
      setHasSaved(true);setSavedStatus('View saved in this browser.');
    } else setSavedStatus('Could not save this view in this browser.');
  };
  const restoreView=()=>{
    try {
      const saved=parseSavedMapView(window.localStorage.getItem(SAVED_MAP_VIEW_KEY),sectors);
      if(saved){applyView(saved);setSavedStatus('Saved view restored.');}
      else {setHasSaved(false);setSavedStatus('No saved view found.');}
    } catch {setSavedStatus('Could not read the saved view in this browser.');}
  };
  const clearView=()=>{
    try {
      window.localStorage.removeItem(SAVED_MAP_VIEW_KEY);
      setHasSaved(false);setSavedStatus('Saved view cleared. Current filters are unchanged.');
    } catch {setSavedStatus('Could not clear the saved view in this browser.');}
  };
  const inspect=(e:MouseEvent<HTMLAnchorElement>,sym:string)=>{
    if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||
      typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
    e.preventDefault();
    opener.current=e.currentTarget;
    setSelected(sym);
  };
  const closeInspector=()=>{returnFocus.current=true;setSelected(null);};
  /* The insights layer's name buttons open the same inspection as a tile, with the button as
     the focus-return target. */
  const openFromButton=(sym:string,el:HTMLElement)=>{opener.current=el;setSelected(sym);};
  useLayoutEffect(()=>{
    if(selected||!returnFocus.current)return;
    returnFocus.current=false;
    const target=opener.current?.isConnected?opener.current:resultsTitle.current;
    target?.focus({preventScroll:true});
  },[selected]);
  useEffect(()=>{
    if(!restored||basis!=='change'||source==='close'||source==='week') return;
    return subscribeHeatMap(state=>setFeed({state,now:Date.now()}),asOf);
  },[restored,asOf,source,basis]);
  const change=<K extends keyof Filters>(k:K,v:Filters[K])=>{setFilters(f=>({...f,[k]:v}));setPage(0);};
  const choose=(v:Source)=>{if(v==='close'||v==='week')setFeed(null);setSource(v);setPage(0);};
  const selectBasis=(v:ColourBasis)=>{setBasisState(v);setPage(0);};
  const reset=()=>{applyView(DEFAULT_MAP_VIEW);setBasisState('change');};
  const scopes=useMemo(()=>({all:rows.length,top50:Math.min(rows.length,50),mid:scopeHeatRows(rows,'mid').length}),[rows]);
  const scoped=useMemo(()=>scopeHeatRows(rows,filters.scope),[rows,filters.scope]);
  const changeData=useMemo(()=>heatMoves(scoped,asOf,feed?.state??null,feed?.now??0,source),[scoped,asOf,feed,source]);
  /* A non-change colour basis reads the close snapshot's own figure for every company in scope:
     its movements carry no quote time, its view is the close, and the move-shaped filters
     (bands, direction, floor, move orders) do not apply to it — the effective filter set drops
     them rather than letting them silently filter a different figure. */
  const basisData=useMemo(()=>basisMoves(scoped,basis),[scoped,basis]);
  const data=basis==='change'?changeData:{view:'close' as const,rows:basisData,eligible:scoped.length,liveCount:0,closeCount:basisData.length,weekCount:0,at:null};
  const effFilters:Filters=basis==='change'?filters:{...filters,bands:[],direction:'',floor:'0',order:'cap'};
  const top=useMemo(()=>Math.max(1,...rows.map(r=>r[4])),[rows]);
  const filtered=useMemo(()=>filterHeat(data.rows,effFilters),[data.rows,effFilters]);
  const compact=view==='compact',list=view==='list';
  const counts=useMemo(()=>{
    const totals:Partial<Record<HeatBand,number>>={};
    for(const item of filterHeat(changeData.rows,{...filters,bands:[]})){
      const band=heatTone(item.move); totals[band]=(totals[band]??0)+1;
    }
    return totals;
  },[changeData.rows,filters]);
  const toneOf=(v:number)=>basis==='change'?heatTone(v):basisTone(basis,v);
  const wordCls=(v:number)=>{const t=toneOf(v);return t==='z'?'flat':t.startsWith('u')?'up':'down';};
  const figFmt=(v:number)=>basisFigure(basis,v);
  const basisMeta=COLOUR_BASES.find(b=>b.key===basis)!;
  const describeTile=(name:string,sym:string,move:number,t:number|null)=>{
    if(basis==='high')return move>=0?`${name}, ${sym}, at its 52-week high at the last published close ${closeDate}`:`${name}, ${sym}, ${Math.abs(move).toFixed(1)} percent below its 52-week high at the last published close ${closeDate}`;
    if(basis==='rsi')return `${name}, ${sym}, RSI ${Math.round(move)} at the last published close ${closeDate}`;
    return `${name}, ${sym}, ${moveWord(move)} ${Math.abs(move).toFixed(2)} percent, ${t==null?datedTileLabel:'delayed '+quoteLabel(t)}`;
  };
  const pages=compact?1:Math.max(1,Math.ceil(filtered.length/PER_PAGE)), here=Math.min(page,pages-1);
  const visible=compact?filtered:filtered.slice(here*PER_PAGE,(here+1)*PER_PAGE);
  const groups=new Map<string,Movement[]>();
  for(const x of visible){
    const label=x.row[2], a=groups.get(label)??[];
    a.push(x);groups.set(label,a);
  }
  /* The treemap (Larger tiles): each sector is a block whose area follows its companies' total
     published market value; inside it, tile area follows each company's published market value.
     A floor of 0.04% of the page's total keeps the smallest names a visible, tappable sliver
     instead of a sub-pixel strip; every larger tile is strictly proportional. Geometry renders
     in percentages of the sector block, so the layout is exact at any width; the measured width
     only drives how much text each tile may carry (see tileLabel). */
  const tree=useMemo(()=>{
    if(compact||list||!visible.length)return null;
    const W=wrapW||1120, cols=W>=900?2:1, GAP=12, PAD=48;
    const sectorW=Math.max(160,(W-(cols-1)*GAP)/cols-PAD);
    const floorV=visible.reduce((s,x)=>s+x.row[4],0)*0.0004;
    const totalArea=W*(cols===2?620:1250);
    const denom=visible.reduce((s,x)=>s+Math.max(x.row[4],floorV),0);
    if(!denom)return null;
    const px=totalArea/denom;
    return [...groups].map(([sector,items])=>{
      const height=Math.max(56,items.reduce((s,x)=>s+Math.max(x.row[4],floorV)*px,0)/sectorW);
      const rects=squarify(items.map(x=>({key:x.row[0],value:Math.max(x.row[4],floorV)})),0,0,sectorW,height);
      const byKey=new Map(rects.map(r=>[r.key,r]));
      return {sector,height,sectorW,tiles:items.flatMap(x=>{const rect=byKey.get(x.row[0]);return rect?[{item:x,rect}]:[];})};
    });
  },[compact,list,visible,groups,wrapW]);
  const inSession=!!feed && feed.state.phase!=='closed';
  let caption:string;
  if(basis!=='change') caption=`Colour: ${basisMeta.label} · last published close · ${dateWord(asOf)} · ${num(data.rows.length)} of ${num(data.eligible)} companies in scope publish this figure at that close; the rest are not coloured by it. From the screen snapshot only — no current-session quotes are mixed in.`;
  else if(data.view==='week') caption=`Last 5 completed sessions · through ${dateWord(asOf)} · ${num(data.weekCount)} of ${num(data.eligible)} companies in scope. From adjusted closes; no current-session quotes.`;
  else if(data.view==='live') caption=data.at
    ? `Current session, delayed · ${num(data.liveCount)} of ${num(data.eligible)} companies in scope with a usable move. Latest trade: ${quoteStamp(data.at)}. ${phaseNote(feed?.state.phase)}`
    : inSession ? 'No usable current-session delayed quotes yet. Choose Last published close to see the snapshot.'
    : 'No current-session map outside the scheduled market window. Choose Last published close for the snapshot.';
  else caption=`Last published close · ${dateWord(asOf)} · ${num(data.closeCount)} of ${num(data.eligible)} companies in scope with a matching move.${source==='auto'&&inSession?' Current delayed coverage is unavailable; no earlier quotes were mixed in.':''}`;
  const activeBasis=data.view==='live' ? feed?.state.session ?? null : null;
  const stampByMinute=useMemo(()=>{
    const labels=new Map<number,string>();
    for(const x of data.rows) if(x.t!=null){
      const minute=Math.floor(x.t/60); if(!labels.has(minute))labels.set(minute,quoteStamp(x.t));
    }
    return labels;
  },[data.rows]);
  const quoteLabel=(t:number)=>stampByMinute.get(Math.floor(t/60))??'time unavailable';
  const closeDate=dateWord(asOf);
  const inspection=selected?bySymbol.get(selected):undefined;
  /* The inspector's sector context ranks the company inside its sector across the whole map —
     the edition's own population, not the current scope or filter result. */
  const inspectionCtx=selected?sectorContext(rows,selected):null;
  // An open inspection stays independent of search/scope edits, so the selected stock still has its own evidence.
  const inspectedMove=inspection?(basis==='change'?heatMoves([inspection],asOf,feed?.state??null,feed?.now??0,data.view).rows[0]:basisMoves([inspection],basis)[0]):undefined;
  const selectedQuote=inspection&&data.view==='live'?usableMapQuote(inspection,asOf,feed?.state??null,feed?.now??0):null;
  const datedPrice=inspection?.[7]??null;
  const listLabel=data.view==='live' ? 'Current session, delayed'
    : data.view==='week' ? 'Last 5 completed sessions through '+dateWord(asOf) : 'Last published close '+dateWord(asOf);
  const datedTileLabel=data.view==='week' ? '5 sessions through '+closeDate : 'last published close '+closeDate;
  const checkedAt=inSession && (source==='auto'||source==='live') && feed?.state.checkedAt;
  return <section className="hm wrap" aria-label="Heat map explorer">
    <HeatControls savedStatus={savedStatus} hasSaved={hasSaved} onSave={saveView} onRestore={restoreView} onClear={clearView} filters={filters} source={source} basis={basis} selectBasis={selectBasis} sectors={sectors} view={view} counts={counts} scopes={scopes} change={change} selectSource={choose} selectView={v=>{setView(v);setPage(0);}} reset={reset} applyPreset={v=>{setFilters(f=>({...f,...v,bands:[]}));setPage(0);}}/>
    <div className="hm-source-note">
      <p className="hm-provenance asof" data-heat-source={data.view}>{caption}</p>
      {basis!=='change'&&<p className="hm-legend" aria-label={`Colour legend: ${basisMeta.label}`}>{basisMeta.legend.map(([tone,label])=><span key={tone} className="hm-legend-item"><span className={`hm-band-swatch ${tone}`} aria-hidden="true"/>{label}</span>)}</p>}
      {basis==='change'&&(source==='auto'||source==='live')&&<p className="asof hm-check-stamp">
        Checks about every 15 sec while this tab is visible during the session. Quotes may still be delayed.
        <span className="hm-last-checked">Last checked: {checkedAt
          ? <time data-heat-last-checked dateTime={new Date(checkedAt).toISOString()}>{new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(checkedAt)} IST</time>
          : inSession ? 'Waiting for feed' : 'No session check'}.</span>
      </p>}
    </div>
    <HeatInsights rows={scoped} asOf={asOf} sector={filters.sector} onSector={s=>change('sector',s)} onPick={openFromButton}/>
    <nav className="hm-context" aria-label="Market time horizons"><a href="/rotation/">Compare weekly sector rotation</a><span className="asof">4- and 13-week returns versus the Nifty 50</span></nav>
    <p className="asof hm-method">Open a company tile for price and source details. Compact tiles use equal size; larger tiles form a treemap whose tile areas follow published market value. Delayed trades older than 30 minutes are left out. {screened===rows.length?'':`${num(screened-rows.length)} screen rows lack a usable sector, market value or symbol and are excluded.`}</p>
    <div className={`hm-inspection-layout ${inspection?'hm-has-inspector':''}`}>
    <section id="heat-results" aria-labelledby="hm-h" className="hm-results" ref={resultsRef}>
      <header className="hm-toolbar"><h2 id="hm-h" ref={resultsTitle} tabIndex={-1} className="t-heading">Map results</h2><p className="asof" role="status">{num(filtered.length)} match{filtered.length===1?'':'es'}{visible.length ? compact ? ' · all on this page' : ` · showing ${num(here*PER_PAGE+1)}–${num(here*PER_PAGE+visible.length)}` : ''}</p></header>
      {!visible.length
        ? <p className="panel pad">{data.rows.length?'No companies match these filters. Try a different search, sector or price move.':'No moves are available on the selected price basis.'}</p>
        : list
          ? <div className="panel table-box" tabIndex={0}><table className="tbl hm-list" aria-label={listLabel}>
            <thead><tr><th scope="col">Company</th><th scope="col">Sector</th><th scope="col" className="r">{basis==='change'?'Change':basisMeta.label}</th><th scope="col">Date or quote time</th></tr></thead>
            <tbody>{visible.map(({row:[sym,name,sector],move,t})=><tr key={sym}><th scope="row"><a href={companyHref(sym)} onClick={e=>inspect(e,sym)} aria-haspopup="dialog" aria-expanded={selected===sym} aria-controls={inspection?INSPECTOR_ID:undefined}><b>{sym}</b></a><small>{name}</small></th><td>{sector}</td><td className={`r ${basis==='change'?moveWord(move):wordCls(move)}`}><MoveFigure move={move} basis={activeBasis} format={basis==='change'?undefined:figFmt}/></td><td>{time(t) ?? dateWord(asOf)}</td></tr>)}</tbody>
          </table></div>
          : tree
          ? <div className="hm-groups hm-groups-tree">{tree.map(({sector,height,sectorW,tiles},i)=>
            <section className="panel pad hm-sector" key={sector} id={`hm-sector-${i}`} aria-label={sector}>
              <h3 className="t-heading">{sector}</h3><div className="hm-tree" style={{height}}>
                {tiles.map(({item:{row:[sym,name],move,t},rect})=>{
                  /* Type is sized to the tile, never truncated: the symbol (and, on full tiles,
                     the name) shrink to fit their tile's width, and a tile whose symbol cannot
                     fit at a legible size drops a label tier instead of clipping a letter. The
                     width factors are measured for Inter semibold capitals / mixed case. */
                  let label=tileLabel(rect.w,rect.h);
                  const symFit=(rect.w-14)/Math.max(1,sym.length*0.78);
                  /* full/mid also carry the move figure, so their symbol must fit at 9px+;
                     a symbol-only tile may go to 7.5px — smaller than that, the tile prints
                     nothing rather than a letter nobody can read. */
                  while((label==='full'||label==='mid')&&symFit<9) label=label==='full'?'mid':'sym';
                  if(label==='sym'&&symFit<7.5) label='none';
                  const symFont=Math.min(15,symFit);
                  const nameFit=(rect.w-14)/Math.max(1,name.length*0.62);
                  if(label==='full'&&nameFit<7) label='mid';
                  const nameFont=Math.min(12,Math.max(7,nameFit));
                  return <a className={`ht hm-tile hm-ttile ${toneOf(move)}`} key={sym} href={companyHref(sym)}
                  onClick={e=>inspect(e,sym)} aria-haspopup="dialog" aria-expanded={selected===sym} aria-controls={inspection?INSPECTOR_ID:undefined}
                  style={{left:`${rect.x/sectorW*100}%`,top:`${rect.y/height*100}%`,width:`${rect.w/sectorW*100}%`,height:`${rect.h/height*100}%`}}
                  title={basis==='change'?`${sym} · ${pct(move,2)} · ${t==null?closeDate:quoteLabel(t)}`:`${sym} · ${figFmt(move)} · ${closeDate}`}
                  aria-label={describeTile(name,sym,move,t)}>
                  {label!=='none'&&<b style={{fontSize:symFont}}>{sym}</b>}
                  {label==='full'&&<span className="hm-tname" style={{fontSize:nameFont}}>{name}</span>}
                  {(label==='full'||label==='mid')&&<MoveFigure move={move} basis={activeBasis} format={basis==='change'?undefined:figFmt}/>}
                  {label==='full'&&time(t)}
                </a>;})}
              </div>
            </section>)}</div>
          : <>{compact&&groups.size>1&&<nav className="hm-sector-jumps" aria-label="Jump to sector">{[...groups.keys()].map((name,i)=>
            <a key={name} href={`#hm-sector-${i}`}>{name}</a>)}</nav>}
          <div className={`hm-groups ${compact?'hm-compact':''}`}>{[...groups].map(([sector,items],i)=>
            <section className="panel pad hm-sector" key={sector} id={`hm-sector-${i}`} aria-label={sector}>
              <h3 className="t-heading">{sector}</h3><div className="hm-tiles">
                {items.map(({row:[sym,name,, ,cap],move,t})=><a className={`ht hm-tile ${toneOf(move)}`} key={sym} href={companyHref(sym)}
                  onClick={e=>inspect(e,sym)} aria-haspopup="dialog" aria-expanded={selected===sym} aria-controls={inspection?INSPECTOR_ID:undefined}
                  style={compact?undefined:{inlineSize: `min(100%, ${Math.round(108+112*Math.sqrt(cap/top))}px)`}}
                  title={compact?(basis==='change'?`${sym} · ${pct(move,2)} · ${t==null?closeDate:quoteLabel(t)}`:`${sym} · ${figFmt(move)} · ${closeDate}`):undefined}
                  aria-label={describeTile(name,sym,move,t)}>
                  <b>{sym}</b><MoveFigure move={move} basis={activeBasis} format={basis==='change'?undefined:figFmt}/>{!compact&&time(t)}
                </a>)}
              </div>
            </section>)}</div></>}
      {pages>1 && <nav className="hm-pages" aria-label="Map pages"><button type="button" className="btn" disabled={here===0} onClick={()=>setPage(here-1)}>Previous</button><span className="asof">Page {here+1} of {pages}</span><button type="button" className="btn" disabled={here>=pages-1} onClick={()=>setPage(here+1)}>Next</button></nav>}
    </section>
    {inspection&&<HeatInspector row={inspection} movement={inspectedMove} view={basis==='change'?data.view:'close'} asOf={asOf}
      price={basis==='change'&&data.view==='live'?selectedQuote?.px??null:datedPrice}
      quoteAt={basis==='change'?selectedQuote?.t??null:null} checkedAt={feed?.now??null}
      colourLabel={basis==='change'?null:basisMeta.label}
      colourProse={basis==='change'?null:basisMeta.prose}
      colourFigure={basis==='change'||!inspectedMove?null:figFmt(inspectedMove.move)}
      sectorCtx={inspectionCtx}
      outsideFilters={!filtered.some(x=>x.row[0]===selected)} onClose={closeInspector}/>}
    </div>
    <noscript><p className="asof">JavaScript is required to update prices or filter the map. The dated tiles are shown above.</p></noscript>
  </section>;
}

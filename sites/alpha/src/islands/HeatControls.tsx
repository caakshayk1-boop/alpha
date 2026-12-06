import { useRef, type KeyboardEvent } from 'react';
import { COLOUR_BASES, HEAT_BANDS, HEAT_SCOPES, type ColourBasis, type Filters, type HeatBand, type HeatView, type Source } from '../lib/heat-map.ts';
import { MAP_WINDOWS, type MapWindow } from '../lib/heat-scale.ts';

interface Props {
  filters: Filters;
  source: Source;
  basis: ColourBasis;
  selectBasis: (b:ColourBasis)=>void;
  mapWindow: MapWindow;
  selectWindow: (w:MapWindow)=>void;
  sectors: string[];
  view: HeatView;
  counts: Partial<Record<HeatBand,number>>;
  scopes: {all:number; top50:number; mid:number};
  change: <K extends keyof Filters>(k:K,v:Filters[K])=>void;
  selectSource: (s:Source)=>void;
  selectView: (v:HeatView)=>void;
  reset: ()=>void;
  hasSaved: boolean;
  savedStatus: string;
  onSave: ()=>void;
  onRestore: ()=>void;
  onClear: ()=>void;
  applyPreset: (p: Pick<Filters, 'direction'|'floor'|'order'|'size'>)=>void;
}
const sizes=[['','All sizes'],['large','Large cap'],['mid','Mid cap'],['small','Small cap'],['micro','Micro cap'],['unknown','Size unavailable']];
const presets = [
  {label:'Big movers', values:{direction:'',floor:'2',order:'swing',size:''}},
  {label:'Large-cap leaders', values:{direction:'up',floor:'0',order:'up',size:'large'}},
  {label:'Large-cap laggards', values:{direction:'down',floor:'0',order:'down',size:'large'}},
];
export default function HeatControls({filters,source,basis,selectBasis,mapWindow,selectWindow,sectors,view,counts,scopes,change,selectSource,selectView,reset,hasSaved,savedStatus,onSave,onRestore,onClear,applyPreset}:Props) {
  const locked = basis !== 'change';   // the move filters describe the day change; they pause while colour shows another published figure
  const basisLabel = COLOUR_BASES.find((b) => b.key === basis)?.prose ?? '';
  const search=useRef<HTMLInputElement>(null);
  const shortcut=(e:KeyboardEvent<HTMLFieldSetElement>)=>{
    const target=e.target;
    if(e.key!=='/'||e.defaultPrevented||e.repeat||e.nativeEvent.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
      !(target instanceof HTMLElement)||target.closest('input,textarea,select,[role="textbox"],[role="combobox"],[contenteditable]'))return;
    e.preventDefault();
    search.current?.focus();
  };
  return <fieldset className="panel pad hm-controls" onKeyDown={shortcut}>
    <legend>Filter the heat map</legend>
    <div className="hm-actions hm-scopes" aria-label="Market scope" role="group">
      {HEAT_SCOPES.map(([key,label])=><button key={key} type="button" className="btn" aria-pressed={filters.scope===key}
        aria-description={scopes[key]+' screen companies'} onClick={()=>change('scope',key)}>{label}<small aria-hidden="true">{scopes[key]}</small></button>)}
    </div>
    {view==='tiles'
      ? <div className="hm-basis-control hm-window-control">
          <span id="hm-window-label" className="hm-window-label">Map window</span>
          <div className="hm-actions" role="group" aria-labelledby="hm-window-label">
            {MAP_WINDOWS.map(w=><button key={w.key} type="button" className="btn" aria-pressed={mapWindow===w.key} onClick={()=>selectWindow(w.key)}>{w.label}</button>)}
          </div>
          <p className="asof hm-scope-note">The treemap colours by the window’s move: the day window uses delayed quotes when the session offers them, else the last published close; the week and month windows read the published closes only.</p>
        </div>
      : <div className="hm-basis-control"><label><span id="hm-source-label">Price basis</span><select aria-labelledby="hm-source-label" className="input" value={source} onChange={e=>selectSource(e.target.value as Source)}>
        <option value="auto">Auto: delayed when available</option><option value="live">Current session only</option><option value="close">Last published close</option><option value="week">Last 5 completed sessions</option>
      </select></label>
      <label><span id="hm-colour-label">Colour by</span><select aria-labelledby="hm-colour-label" className="input" value={basis} onChange={e=>selectBasis(e.target.value as ColourBasis)}>
        {COLOUR_BASES.map((b)=><option key={b.key} value={b.key}>{b.label}</option>)}
      </select></label></div>}
    <p className="asof hm-scope-note">These are screen groups, not Nifty index constituents.{locked && <> The colour now shows the {basisLabel} at the last published close; the price basis above applies to the day-change colouring.</>}</p>
    {locked && <p className="asof hm-basis-note">Move bands, quick views, direction and minimum move filter the day change, so they are paused while the colour shows the {basisLabel}.</p>}
    <div className="hm-actions hm-presets" aria-label="Quick views" role="group">
      {presets.map(({label,values})=><button key={label} type="button" className="btn" disabled={locked}
        aria-pressed={Object.entries(values).every(([k,v])=>filters[k as keyof Filters]===v)}
        onClick={()=>applyPreset(values)}>{label}</button>)}
    </div>
    <div className="hm-bands" role="group" aria-label="Move bands" aria-disabled={locked}>
      <span className="hm-band-label">Filter by move band</span>
      <div className="hm-band-row"><button className="btn" type="button" disabled={locked} aria-pressed={!filters.bands.length} onClick={()=>change('bands',[])}>All bands</button>
      {HEAT_BANDS.map(([key,label])=><button key={key} type="button" className="btn hm-band" disabled={locked}
        aria-pressed={filters.bands.includes(key)} onClick={()=>change('bands',filters.bands.includes(key)?filters.bands.filter(x=>x!==key):[...filters.bands,key])}>
        <span className={`hm-band-swatch ${key}`} aria-hidden="true"/><span>{label}</span><small aria-hidden="true">{counts[key]??0}</small>
      </button>)}</div>
    </div>
    <div className="hm-fields hm-primary">
      <label>Company name or ticker<input ref={search} aria-keyshortcuts="/" aria-describedby="hm-search-shortcut" maxLength={60} type="search" className="input" value={filters.q} placeholder="Search companies" onChange={e=>change('q',e.target.value)}/></label>
      <div className="hm-actions">
        <button type="button" className="btn" aria-pressed={view==='compact'} onClick={()=>selectView('compact')}>Compact all</button>
        <button type="button" className="btn" aria-pressed={view==='tiles'} onClick={()=>selectView('tiles')}>Treemap</button>
        <button type="button" className="btn" aria-pressed={view==='list'} onClick={()=>selectView('list')}>List</button>
        <button type="button" className="btn" onClick={reset}>Reset</button>
      </div>
    </div>
    <div className="hm-saved">
      <p id="hm-search-shortcut" className="asof">Press <kbd>/</kbd> from a map filter button to jump to company search.</p>
      <div className="hm-actions" role="group" aria-label="Saved map view">
        <button type="button" className="btn" onClick={onSave}>Save current view</button>
        <button type="button" className="btn" disabled={!hasSaved} onClick={onRestore}>Restore saved view</button>
        <button type="button" className="btn" disabled={!hasSaved} onClick={onClear}>Clear saved view</button>
      </div>
      <p role="status" className="asof">{savedStatus}</p>
    </div>
    <details className="hm-extra"><summary>More filters</summary><div className="hm-fields">
      <label><span id="hm-sector-label">Sector</span><select aria-labelledby="hm-sector-label" className="input" value={filters.sector} onChange={e=>change('sector',e.target.value)}>
        <option value="">All sectors</option>{sectors.map(s=><option key={s}>{s}</option>)}
      </select></label>
      <label><span id="hm-size-label">Company size</span><select aria-labelledby="hm-size-label" className="input" value={filters.size} onChange={e=>change('size',e.target.value)}>
        {sizes.map(([v,l])=><option key={v} value={v}>{l}</option>)}
      </select></label>
      <label><span id="hm-direction-label">Direction</span><select aria-labelledby="hm-direction-label" className="input" disabled={locked} value={filters.direction} onChange={e=>change('direction',e.target.value)}>
        <option value="">Any move</option><option value="up">Up</option><option value="down">Down</option><option value="flat">Unchanged</option>
      </select></label>
      <label><span id="hm-floor-label">Minimum absolute move</span><select aria-labelledby="hm-floor-label" className="input" disabled={locked} value={filters.floor} onChange={e=>change('floor',e.target.value)}>
        {[0,1,2,3,5].map(x=><option key={x} value={x}>{x ? x+'% or more' : 'Any size move'}</option>)}
      </select></label>
      <label><span id="hm-order-label">Order</span><select aria-labelledby="hm-order-label" className="input" disabled={locked} value={filters.order} onChange={e=>change('order',e.target.value)}>
        <option value="cap">Largest first</option><option value="swing">Biggest moves</option><option value="up">Highest change first</option><option value="down">Lowest change first</option>
      </select></label>
    </div></details>
  </fieldset>;
}

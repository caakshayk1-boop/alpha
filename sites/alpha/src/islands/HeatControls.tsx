import type { Filters, Source } from '../lib/heat-map.ts';

interface Props {
  filters: Filters;
  source: Source;
  sectors: string[];
  list: boolean;
  change: <K extends keyof Filters>(k:K,v:Filters[K])=>void;
  selectSource: (s:Source)=>void;
  selectList: (v:boolean)=>void;
  reset: ()=>void;
  applyPreset: (p: Pick<Filters, 'direction'|'floor'|'order'|'size'>)=>void;
}
const sizes=[['','All sizes'],['large','Large cap'],['mid','Mid cap'],['small','Small cap'],['micro','Micro cap'],['unknown','Size unavailable']];
const presets = [
  {label:'Big movers', values:{direction:'',floor:'2',order:'swing',size:''}},
  {label:'Large-cap leaders', values:{direction:'up',floor:'0',order:'up',size:'large'}},
  {label:'Large-cap laggards', values:{direction:'down',floor:'0',order:'down',size:'large'}},
];
export default function HeatControls({filters,source,sectors,list,change,selectSource,selectList,reset,applyPreset}:Props) {
  return <fieldset className="panel pad hm-controls">
    <legend>Filter the sector map</legend>
    <div className="hm-actions hm-presets" aria-label="Quick views" role="group">
      {presets.map(({label,values})=><button key={label} type="button" className="btn"
        aria-pressed={Object.entries(values).every(([k,v])=>filters[k as keyof Filters]===v)}
        onClick={()=>applyPreset(values)}>{label}</button>)}
    </div>
    <div className="hm-fields">
      <label>Company name or ticker<input maxLength={60} type="search" className="input" value={filters.q} placeholder="Search companies" onChange={e=>change('q',e.target.value)}/></label>
      <label><span id="hm-sector-label">Sector</span><select aria-labelledby="hm-sector-label" className="input" value={filters.sector} onChange={e=>change('sector',e.target.value)}>
        <option value="">All sectors</option>{sectors.map(s=><option key={s}>{s}</option>)}
      </select></label>
      <label><span id="hm-size-label">Company size</span><select aria-labelledby="hm-size-label" className="input" value={filters.size} onChange={e=>change('size',e.target.value)}>
        {sizes.map(([v,l])=><option key={v} value={v}>{l}</option>)}
      </select></label>
      <label><span id="hm-direction-label">Direction</span><select aria-labelledby="hm-direction-label" className="input" value={filters.direction} onChange={e=>change('direction',e.target.value)}>
        <option value="">Any move</option><option value="up">Up</option><option value="down">Down</option><option value="flat">Unchanged</option>
      </select></label>
      <label><span id="hm-floor-label">Minimum absolute move</span><select aria-labelledby="hm-floor-label" className="input" value={filters.floor} onChange={e=>change('floor',e.target.value)}>
        {[0,1,2,3,5].map(x=><option key={x} value={x}>{x ? x+'% or more' : 'Any size move'}</option>)}
      </select></label>
      <label><span id="hm-order-label">Order</span><select aria-labelledby="hm-order-label" className="input" value={filters.order} onChange={e=>change('order',e.target.value)}>
        <option value="cap">Largest companies</option><option value="swing">Biggest moves</option><option value="up">Highest change first</option><option value="down">Lowest change first</option>
      </select></label>
      <label><span id="hm-source-label">Price basis</span><select aria-labelledby="hm-source-label" className="input" value={source} onChange={e=>selectSource(e.target.value as Source)}>
        <option value="auto">Auto: delayed when available</option><option value="live">Current session only</option><option value="close">Last published close</option>
      </select></label>
      <div className="hm-actions">
        <button type="button" className="btn" aria-pressed={!list} onClick={()=>selectList(false)}>Tiles</button>
        <button type="button" className="btn" aria-pressed={list} onClick={()=>selectList(true)}>List</button>
        <button type="button" className="btn" onClick={reset}>Reset</button>
      </div>
    </div>
  </fieldset>;
}

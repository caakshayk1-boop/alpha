import { DEFAULT_FILTERS, HEAT_BANDS, type Filters, type HeatView, type Source } from './heat-map.ts';

export type MapPreferences = {filters:Filters;source:Source;view:HeatView};
export const DEFAULT_MAP_VIEW:MapPreferences = {filters:DEFAULT_FILTERS,source:'auto',view:'compact'};
export const SAVED_MAP_VIEW_KEY = 'alpha.heatmap.view.v1';
const choices = <T extends string>(value:unknown, options:readonly T[], fallback:T):T =>
  options.includes(value as T) ? value as T : fallback;
const object = (x:unknown):Record<string,unknown>|null =>
  x !== null && typeof x === 'object' && !Array.isArray(x) ? x as Record<string,unknown> : null;

function decodeMapView(value:unknown, sectors:readonly string[]):MapPreferences|null {
  const v=object(value), f=object(v?.filters);
  if(!v||!f)return null;
  const bands=Array.isArray(f.bands)?f.bands:[];
  return {
    filters:{
      scope:choices(f.scope,['all','top50','mid'],'all'),
      q:typeof f.q==='string'?f.q.slice(0,60):'',
      sector:typeof f.sector==='string'&&sectors.includes(f.sector)?f.sector:'',
      size:choices(f.size,['','large','mid','small','micro','unknown'],''),
      direction:choices(f.direction,['','up','down','flat'],''),
      floor:choices(f.floor,['0','1','2','3','5'],'0'),
      order:choices(f.order,['cap','swing','up','down'],'cap'),
      bands:HEAT_BANDS.filter(([band])=>bands.includes(band)).map(([band])=>band),
    },
    source:choices(v.source,['auto','live','close','week'],'auto'),
    view:choices(v.view,['compact','tiles','list'],'compact'),
  };
}

export function parseSavedMapView(raw:string|null, sectors:readonly string[]):MapPreferences|null {
  if(raw==null)return null;
  try {
    const parsed=object(JSON.parse(raw));
    return parsed?.version===1?decodeMapView(parsed,sectors):null;
  } catch {return null;}
}

export function stringifyMapView({filters,source,view}:MapPreferences) {
  // A view stores only preferences: never the open inspection, page or quotes.
  const {q,sector,size,direction,floor,order,bands,scope}=filters;
  return JSON.stringify({version:1,filters:{q,sector,size,direction,floor,order,bands,scope},source,view});
}

export function parseMapLocation(search:string, state:unknown, sectors:readonly string[]) {
  const params=new URLSearchParams(search);
  const qFilters=['q','sector','size','direction','floor','order','bands','scope'];
  const history=object(state);
  // A same-entry history snapshot includes edits made after arriving via a link. Mismatched URL snapshots aren't reused.
  const historyView=(history?.search===search || (history?.search===undefined&&!search))?decodeMapView(history,sectors):null;
  if(historyView) return {prefs:historyView,page:positivePage(history?.page),selected:history?.selected};
  if(![...qFilters,'source','view','page'].some(key=>params.has(key)))return null;
  const filters=Object.fromEntries(qFilters.map(key=>[key,params.get(key)]));
  const prefs=decodeMapView({filters:{...filters,bands:params.getAll('bands').flatMap(x=>x.split(','))},source:params.get('source'),view:params.get('view')},sectors);
  return prefs?{prefs,page:positivePage(Number(params.get('page'))-1),selected:null}:null;
}

function positivePage(value:unknown) {
  return typeof value==='number'&&Number.isSafeInteger(value)&&value>0?value:0;
}

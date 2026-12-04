// A single signed-out, read-only market snapshot. Reference values must never be used as trade fills.
import { readMarketTickerFx } from './market-ticker-fx.mjs';
const PATH='/api/market-ticker';
export const TICKER_SCHEMA='askakshay-market-ticker/1';
const ROOT='https://alpha.askakshay.com';
const NSE_MARKET='https://www.nseindia.com/market-data/indices';
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const SYMBOL=/^[A-Z0-9&-]{1,20}$/;
const finite=(x)=>typeof x==='number'&&Number.isFinite(x);
const validDay=(x)=>DAY.test(x??'')&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const closeLabels=[['nifty','Nifty 50'],['banknifty','Nifty Bank'],['vix','India VIX']];
const fxLabels=[['usdinr','USD/INR','INR'],['myrinr','MYR/INR','INR'],['usdidr','USD/IDR','IDR'],['aedinr','AED/INR','INR'],['inridr','INR/IDR','IDR'],['myridr','MYR/IDR','IDR']];
const commodities=[['gold','Gold','USD/oz t'],['silver','Silver','USD/oz t'],['brent','Brent oil','USD/bbl']];
const headers={'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=120, s-maxage=900','x-content-type-options':'nosniff'};
const response=(o,status=200,over={})=>new Response(JSON.stringify(o),{status,headers:{...headers,...over}});
const blank=(id,label,unit)=>({id,label,value:null,change:null,asOf:null,basis:'unavailable',source:'',unit,decimals:2});
const ignore=()=>null;

export function screenMovers(payload) {
  const s=payload?.as_of, rows=payload?.rows, columns=payload?.cols;
  const none={asOf:null,coverage:0,total:0,up:[],down:[]};
  if(!validDay(s)||!Array.isArray(rows)||!Array.isArray(columns)||rows.length>5000)return none;
  const [i,r,d]=['sym','r1d','price_as_of'].map(k=>columns.indexOf(k));
  if(Math.min(i,r,d)<0) return none;
  const counts=new Map();
  for(const row of rows) if(Array.isArray(row)&&SYMBOL.test(row[i]??'')) counts.set(row[i],(counts.get(row[i])??0)+1);
  const eligible=rows.flatMap(row=>Array.isArray(row)&&counts.get(row[i])===1&&row[d]===s&&finite(row[r])
    ?[{symbol:row[i],change:row[r]}]:[]);
  const tie=(a,b)=>a.symbol.localeCompare(b.symbol,'en');
  return {asOf:s,coverage:eligible.length,total:counts.size,
    up:eligible.filter(x=>x.change>0).sort((a,b)=>b.change-a.change||tie(a,b)).slice(0,5),
    down:eligible.filter(x=>x.change<0).sort((a,b)=>a.change-b.change||tie(a,b)).slice(0,5)};
}

export function existingIndexRows(payload, now=Date.now()) {
  const q=Array.isArray(payload?.quotes)?payload.quotes:[];
  return closeLabels.map(([id,label])=>{
    const z=blank(id,label,id==='vix'?'%':'pts');
    const found=q.filter(x=>x?.id===id);
    const a=found.length===1?found[0]:null;
    if(!finite(a?.price)||a.price<=0||!finite(a?.at)||a.at<946684800||a.at*1000>now+300000)return z;
    return {...z,value:a.price,change:finite(a.pct)?a.pct:null,asOf:new Date(a.at*1000).toISOString(),
      basis:'delayed quote',source:'Yahoo Finance via Alpha',sourceUrl:NSE_MARKET};
  });
}

const commodityRefs={
    gold:'https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices',
    silver:'https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices',
    brent:'https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RBRTE&f=D'
  };
const unavailableCommodity=([id,label,unit])=>({...blank(id,label,unit),source:id==='brent'?'EIA source page':'LBMA source page',
    basis:'values not republished',sourceUrl:commodityRefs[id]});
export function unavailableCommodities() {
  return commodities.map(unavailableCommodity);
}

/** Gold, silver and Brent at their delayed futures quotes, read from the same payload as the indices
 *  (the /api/quotes list carries all three). The same print-time discipline as existingIndexRows: a
 *  missing, stale-stamped or future print is not a price. A commodity Yahoo does not price keeps the
 *  old honest row — no value, with the reference source named — never an invented one. */
export function commodityRows(payload, now=Date.now()) {
  const q=Array.isArray(payload?.quotes)?payload.quotes:[];
  return commodities.map((row)=>{
    const [id,label,unit]=row;
    const found=q.filter(x=>x?.id===id);
    const a=found.length===1?found[0]:null;
    if(!finite(a?.price)||a.price<=0||!finite(a?.at)||a.at<946684800||a.at*1000>now+300000)return unavailableCommodity(row);
    return {id,label,value:a.price,change:finite(a.pct)?a.pct:null,asOf:new Date(a.at*1000).toISOString(),
      basis:'delayed quote',source:'Yahoo Finance via Alpha',sourceUrl:null,unit,decimals:2};
  });
}

export function fxAdapt(rows, today, state = 'reference') {
  const suffix=state==='last-good'?' (last good)':state==='published-fallback'?' (published fallback)':'';
  return fxLabels.map(([id,label,unit])=>{
    const z=blank(id,label,unit);
    const q=rows.find(x=>String(x.key??'').toLowerCase().replace('/','')===id);
    if(!q||!finite(q.value)||q.value<=0||!validDay(q.asOf)||q.asOf>today)return z;
    return {...z,value:q.value,change:finite(q.changePct)?q.changePct:null,asOf:q.asOf,
      basis:(id==='aedinr'?'indicative cross via USD peg':'daily derived reference')+suffix,
      source:id==='aedinr'?'ECB + CBUAE USD peg':'ECB',sourceUrl:q.sourceUrl,
      ...(q.policySourceUrl?{policySourceUrl:q.policySourceUrl}:{})};
  });
}

const mirrorKey='https://alpha.askakshay.com/__askakshay_ticker_v1';
export async function makeMarketTicker(req, env, ctx, options={}){
  if(req.method!=='GET')return response({error:'GET only'},405,{allow:'GET','cache-control':'no-store'});
  const cache=options.cache??globalThis.caches?.default;
  const hit=await cache?.match(mirrorKey).catch(ignore);
  if(hit)return hit;
  const fetcher=options.fetch??fetch, now=options.now??new Date(), today=now.toISOString().slice(0,10);
  const moversPromise=env.ASSETS.fetch(new Request(ROOT+'/data/screen-lite.json')).then(r=>r.ok?r.json():null).catch(ignore).then(screenMovers);
  const fxPromise=readMarketTickerFx({fetcher,now,cache,waitUntil:ctx?.waitUntil?.bind(ctx)})
    .catch(()=>({rows:[],state:'unavailable'}));
  const movers=await moversPromise;
  const day=movers.asOf&&movers.asOf<=today?movers.asOf:null;
  const indexPromise=Promise.resolve().then(()=>options.indices?.()).catch(ignore);
  const [index,fx]=await Promise.all([indexPromise,fxPromise]);
  const out={schema:TICKER_SCHEMA,movers:day?movers:screenMovers(null),quotes:[
    ...existingIndexRows(index, now.valueOf()),...fxAdapt(fx.rows,today,fx.state),
    ...commodityRows(index, now.valueOf())]};
  const ok=out.movers.coverage>0||out.quotes.some(x=>x.value!==null);
  const complete=fx.state==='reference'&&out.quotes.every(x=>x.value!==null)&&out.movers.coverage>0;
  const res=response(out,ok?200:503,complete?{}:{'cache-control':'public, max-age=30, s-maxage=60'});
  if(ok&&cache&&ctx?.waitUntil)ctx.waitUntil(cache.put(mirrorKey,res.clone()).catch(ignore));
  return res;
}
async function boundTickerSnapshot(upstream, timeoutMs) {
  const controller=new AbortController();
  let timer;
  const deadline=new Promise((_,reject)=>{
    timer=setTimeout(()=>{
      controller.abort();
      reject(Error('upstream deadline'));
    },timeoutMs);
  });
  try {
    // Only this public Alpha endpoint is reachable through the relay. Do not
    // forward the caller's path, query, cookies, headers or redirect chain.
    // workerd supports manual, not error; the status check rejects every 3xx.
    const req=new Request(ROOT+PATH,{method:'GET',signal:controller.signal,redirect:'manual',headers:{accept:'application/json'}});
    const deliver=async()=>{
      const r=await upstream.fetch(req);
      if(!r.ok)throw Error('upstream unavailable');
      const raw=await r.text();
      if(raw.length>26000)throw Error('upstream size');
      const data=JSON.parse(raw);
      if(data?.schema!==TICKER_SCHEMA||!Array.isArray(data.quotes)||!data.movers)throw Error('upstream schema');
      return [data,r.headers.get('cache-control')??''];
    };
    // Bound response-body time as well as header time, even if the binding's
    // implementation does not propagate a Request's abort to its response.
    return await Promise.race([deliver(),deadline]);
  } finally {
    clearTimeout(timer);
  }
}

export async function relayMarketTicker(req, env, ctx, options={}) {
  if(req.method!=='GET')return response({error:'GET only'},405,{allow:'GET','cache-control':'no-store'});
  const key=new URL(PATH,req.url);
  const cache=options.cache??globalThis.caches?.default;
  const hit=await cache?.match(key.href).catch(ignore);
  if(hit)return hit;
  try{
    const upstream=env?.MARKET_TICKER_UPSTREAM;
    if(typeof upstream?.fetch!=='function')throw Error('upstream binding absent');
    const [data,upstreamCache]=await boundTickerSnapshot(upstream,options.timeoutMs??10000);
    const out=response(data,200,upstreamCache.includes('s-maxage=900')?{}:{'cache-control':'public, max-age=30, s-maxage=60'});
    if(cache&&ctx?.waitUntil)ctx.waitUntil(cache.put(key.href,out.clone()).catch(ignore));
    return out;
  }catch{
    return response({schema:TICKER_SCHEMA,error:'Dated market snapshot temporarily unavailable'},503,{'cache-control':'no-store'});
  }
}

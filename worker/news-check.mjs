// Explicit browser action for Alpha News. Scheduled files and story dates are never changed.
const UPSTREAM='https://tripwire.askakshay.com/api/news/catchup';
const SCHEMA='tripwire-news-ondemand/1';
const MAX_BYTES=192000;
const json=(body,status=200,extra={})=>Response.json(body,{status,headers:{'cache-control':'no-store',...extra}});
const unavailable=()=>json({ok:false,error:'On-demand market check unavailable'},503);

async function boundedJson(res) {
  if(!res.ok||res.redirected||!res.body||!/^application\/json(?:;|$)/i.test(res.headers.get('content-type')??'')||
    Number(res.headers.get('content-length'))>MAX_BYTES)throw Error('upstream response');
  const reader=res.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let text='',size=0,ended=false;
  try {
    for(;;){
      const {value,done}=await reader.read();
      if(done){ended=true;break;}
      size+=value.byteLength;
      if(size>MAX_BYTES)throw Error('upstream size');
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } finally {
    if(ended) reader.releaseLock();
    else {try{void reader.cancel().catch(()=>{});}catch{}}
  }
}

export async function checkAlphaMarketNews(req,{fetcher=fetch,now=Date.now,timeoutMs=19_000}={}) {
  if(req.method!=='POST')return json({ok:false,error:'POST only'},405,{allow:'POST'});
  const url=new URL(req.url);
  if(url.search||req.body||req.headers.get('origin')!==url.origin||
    req.headers.get('x-alpha-news-check')!=='1'||(req.headers.get('sec-fetch-site')??'same-origin')!=='same-origin')
    return json({ok:false,error:'Use Check for new stories on Alpha'},403);
  const controller=new AbortController();
  let timer;
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('deadline'));},timeoutMs);});
  try {
    const fromTripwire=async()=>{
      // Fixed public path, anonymous GET. workerd manual + explicit 3xx rejection; never forward browser inputs.
      const res=await fetcher(UPSTREAM,{method:'GET',redirect:'manual',signal:controller.signal,headers:{accept:'application/json'}});
      const body=await boundedJson(res);
      if(body?.ok===true&&body.onDemand===false)return json({ok:true,onDemand:false});
      if(body?.ok!==true||body.schema!==SCHEMA||body.onDemand!==true||body.scope!=='market'||
        (body.status!=='ok'&&body.status!=='partial')||!Array.isArray(body.events)||body.events.length>30||
        typeof body.refreshedAt!=='string'||!/(?:Z|[+-]\d{2}:\d{2})$/i.test(body.refreshedAt))return unavailable();
      const at=Date.parse(body.refreshedAt),clock=now();
      if(!Number.isFinite(at)||at>clock||clock-at>=86_400_000)return unavailable();
      return json({ok:true,schema:SCHEMA,onDemand:true,scope:'market',status:body.status,refreshedAt:body.refreshedAt,events:body.events});
    };
    return await Promise.race([fromTripwire(),deadline]);
  } catch {return unavailable();}
  finally {clearTimeout(timer);}
}

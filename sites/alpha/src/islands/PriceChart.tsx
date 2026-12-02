import { useEffect, useMemo, useState } from 'react';
import { averageAt, chartBars, type ChartFeed, type Period } from '../lib/chart-periods.ts';
import '../styles/price-chart.css';

const periods=[['daily','Daily'],['weekly','Weekly'],['monthly','Monthly']] as const;
const WINDOWS:Record<Period,readonly number[]>={daily:[30,60,120],weekly:[13,26,52],monthly:[6,12,24]};
const DEFAULT:Record<Period,number>={daily:60,weekly:26,monthly:12};
const fmt=(v:number)=>'₹'+v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=(v:number)=>new Date(v*1000).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
const mini=(v:number)=>new Date(v*1000).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'});
const pct=(v:number)=>`${v<0?'−':v>0?'+':''}${Math.abs(v).toFixed(2)}%`;

export default function PriceChart({sym,snapshotDay}:{sym:string;snapshotDay:string|null}){
  const [period, setPeriod]=useState<Period>('daily'), [count,setCount]=useState(60);
  const [kind,setKind]=useState<'line'|'candles'>('line'), [average,setAverage]=useState(false);
  const [data,setData]=useState<ChartFeed|null>(null), [error,setError]=useState(false), [retry,setRetry]=useState(0);
  const [selected,setSelected]=useState<number|null>(null);
  useEffect(()=>{
    const request=new AbortController();
    const timer=window.setTimeout(()=>{request.abort();setError(true);},12000);
    setData(null);setError(false);setSelected(null);
    fetch(`/api/chart?s=${encodeURIComponent(sym)}&r=2y`,{signal:request.signal})
      .then(r=>{if(!r.ok) throw Error();return r.json();})
      .then((j:ChartFeed)=>{
        if(request.signal.aborted)return;
        if(!Array.isArray(j?.t)||!Array.isArray(j?.c)||j.t.length!==j.c.length)throw Error();
        setData(j);
      }).catch(()=>{if(!request.signal.aborted)setError(true);}).finally(()=>window.clearTimeout(timer));
    return ()=>{window.clearTimeout(timer);request.abort();};
  },[sym,retry]);
  const all=useMemo(()=>chartBars(data,snapshotDay,period),[data,snapshotDay,period]);
  const bars=all.slice(-count), ma=average?averageAt(all,20).slice(-count):[];
  const last=bars.at(-1), at=selected==null?bars.length-1:Math.min(selected,bars.length-1), chosen=bars[at];
  const changes=last&&bars.length>1?(last.close/bars[0].close-1)*100:null;
  const missing=bars.filter(b=>!b.candle).length;
  const marks=bars.flatMap(b=>kind==='candles'&&b.candle?[b.candle.low,b.candle.high]:[b.close]);
  const vals=[...marks,...ma.filter((v):v is number=>v!=null)];
  const min=vals.length?Math.min(...vals):0,max=vals.length?Math.max(...vals):1;
  const pad=Math.max((max-min)*0.08,max*0.002,0.01), lo=Math.max(0,min-pad), hi=max+pad;
  const W=720,H=246, x=(i:number)=>(i+.5)*W/Math.max(1,bars.length), y=(v:number)=>H-(v-lo)*H/(hi-lo);
  const width=Math.min(14,W/Math.max(1,bars.length)*.63);
  const units=period==='daily'?'sessions':period==='weekly'?'weeks':'months';
  const line=(v:(number|null)[])=>v.map((n,i)=>n==null?'':`${x(i)},${y(n)}`).filter(Boolean).join(' ');
  return <figure className="panel alpha-price" aria-label={`Price history for ${sym}`}>
    <header className="ap-head">
      <div><p className="ap-label">Historical price · NSE</p><h2 className="t-heading">Price history</h2></div>
      {last&&<div className="ap-last"><strong>{fmt(last.close)}</strong><span className="asof">Last included · {day(last.t)}</span></div>}
    </header>
    <div className="ap-controls">
      <div className="ap-switch" role="group" aria-label="Candle period">{periods.map(([p,label])=><button key={p} type="button" aria-pressed={period===p} onClick={()=>{setPeriod(p);setCount(DEFAULT[p]);setSelected(null);}}>{label}</button>)}</div>
      <div className="ap-switch" role="group" aria-label="Chart style"><button type="button" aria-pressed={kind==='line'} onClick={()=>setKind('line')}>Line</button><button type="button" aria-pressed={kind==='candles'} onClick={()=>setKind('candles')}>Candles</button></div>
      <label className="ap-range"><span>Window</span><select value={count} onChange={e=>{setCount(Number(e.target.value));setSelected(null);}}>{WINDOWS[period].map(n=><option key={n} value={n}>{n} {units}</option>)}</select></label>
    </div>
    {error?<div className="ap-message" role="status">Price history could not load. <button className="btn" type="button" onClick={()=>setRetry(r=>r+1)}>Try again</button></div>
    :!data?<p className="ap-message" role="status">Loading price history…</p>
    :!last?<p className="ap-message" role="status">Not enough dated prices for this period. Try Daily.</p>
    :<>
      <div className="ap-plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${sym} ${period} ${kind}, ${bars.length} ${units} through ${day(last.t)}`}>
          {[0,.25,.5,.75,1].map(i=><line className="ap-grid" key={i} x1="0" x2={W} y1={H*i} y2={H*i} vectorEffect="non-scaling-stroke"/>)}
          {kind==='line' ? <><polyline className="ap-line" points={line(bars.map(b=>b.close))} vectorEffect="non-scaling-stroke"/>{bars.length===1&&<circle className="ap-dot" cx={x(0)} cy={y(bars[0].close)} r="4"/>}</>
            : bars.map((b,i)=>b.candle?<g key={b.key} data-candle className={b.close>b.candle.open?'ap-up':b.close<b.candle.open?'ap-down':'ap-flat'}>
              <line x1={x(i)} x2={x(i)} y1={y(b.candle.high)} y2={y(b.candle.low)} vectorEffect="non-scaling-stroke"/>
              <rect x={x(i)-width/2} width={width} y={Math.min(y(b.candle.open),y(b.close))} height={Math.max(1,Math.abs(y(b.candle.open)-y(b.close)))}/>
            </g>:null)}
          {ma.some(v=>v!=null)&&<polyline data-average className="ap-avg" points={line(ma)} vectorEffect="non-scaling-stroke"/>}
          {selected!=null&&<line className="ap-guide" x1={x(at)} x2={x(at)} y1="0" y2={H} vectorEffect="non-scaling-stroke"/>}
        </svg>
        <div className="ap-axis asof" aria-hidden="true">{[hi,(hi+lo)/2,lo].map((v,i)=><span key={i}>{v.toLocaleString('en-IN',{maximumFractionDigits:max>100?0:2})}</span>)}</div>
      </div>
      <div className="ap-dates asof"><span>{mini(bars[0].t)}</span>{bars.length>1&&<span>{mini(last.t)}</span>}</div>
      {kind==='candles'&&missing>0&&<p className="asof">{missing} of {bars.length} candles lack complete open/high/low data and are not drawn. Line still shows the closes.</p>}
      <fieldset className="ap-inspect">
        <legend>Inspect a price</legend>
        {bars.length>1&&<input type="range" aria-label="Inspect a price by date" min="0" max={bars.length-1} value={at} aria-valuetext={day(chosen.t)} onChange={e=>setSelected(Number(e.target.value)===bars.length-1?null:Number(e.target.value))}/>}
        <p className="ap-read" aria-live="polite"><b>{day(chosen.t)}</b><span>Close {fmt(chosen.close)}</span>{kind==='candles'&&chosen.candle&&<span>Open {fmt(chosen.candle.open)} · High {fmt(chosen.candle.high)} · Low {fmt(chosen.candle.low)}</span>}</p>
      </fieldset>
      <div className="ap-foot"><label><input type="checkbox" checked={average} onChange={e=>setAverage(e.target.checked)}/> 20-period average</label>{changes!=null&&<span className="asof">Window change: {pct(changes)}</span>}</div>
      {average&&!ma.some(v=>v!=null)&&<p className="asof">At least 20 dated {units} are needed for the average.</p>}
    </>}
    <figcaption className="asof">Yahoo Finance historical bars, not an official NSE closing feed. Weekly and monthly bars use completed daily prices through the last date shown; the latest period may still be in progress.</figcaption>
  </figure>;
}

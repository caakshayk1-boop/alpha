import { useEffect, useMemo, useState } from 'react';
import { averageAt, chartBars, rsiAt, withScreenClose, type ChartFeed } from '../lib/chart-periods.ts';
import '../styles/price-chart.css';
import { chartView, readChartView, saveChartView, WINDOWS, DEFAULT_WINDOW, type ChartView } from '../lib/chart-view.ts';
import CompanyPriceStrip, { type PriceFacts } from './CompanyPriceStrip.tsx';
import SeriesChart, { type ChartOverlay } from '@askakshay/ui/components/SeriesChart.tsx';

const periods=[['daily','Daily'],['weekly','Weekly'],['monthly','Monthly']] as const;
const fmt=(v:number)=>'₹'+v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=(v:number)=>new Date(v*1000).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
const pct=(v:number)=>`${v<0?'−':v>0?'+':''}${Math.abs(v).toFixed(2)}%`;

/* The company chart is the family's one chart (SeriesChart, packages/ui) fed by this page's own
   pipeline: the /api/chart feed completed by the screen's dated close, barred into the selected
   period. The averages and the RSI are the shared chart-series mathematics over the same bars —
   the 20-period average on the period's bars, the 200-day average computed on daily bars and
   carried onto the period's bars by date, the RSI on the period's bars — exactly as this chart
   has always computed them, now from the one implementation every site shares. */
export default function PriceChart({sym,snapshotDay,facts}:{sym:string;snapshotDay:string|null;facts?:PriceFacts}){
  const [view,setView]=useState<ChartView>(()=>chartView(null));
  const {period,count,average,ma200,showRsi}=view;
  useEffect(()=>{ try { setView(readChartView(window.localStorage)); } catch { /* restricted origin */ } },[]);
  const updateView=(change:Partial<ChartView>)=>{
    const next=chartView({...view,...change});
    setView(next);
    try { saveChartView(window.localStorage,next); } catch { /* restricted origin */ }
  };
  const [data,setData]=useState<ChartFeed|null>(null), [error,setError]=useState(false), [retry,setRetry]=useState(0);
  useEffect(()=>{
    const request=new AbortController();
    const timer=window.setTimeout(()=>{request.abort();setError(true);},12000);
    setData(null);setError(false);
    fetch(`/api/chart?s=${encodeURIComponent(sym)}&r=2y`,{signal:request.signal})
      .then(r=>{if(!r.ok) throw Error();return r.json();})
      .then((j:ChartFeed)=>{
        if(request.signal.aborted)return;
        if(!Array.isArray(j?.t)||!Array.isArray(j?.c)||j.t.length!==j.c.length)throw Error();
        setData(j);
      }).catch(()=>{if(!request.signal.aborted)setError(true);}).finally(()=>window.clearTimeout(timer));
    return ()=>{window.clearTimeout(timer);request.abort();};
  },[sym,retry]);
  // The chart, the averages and the RSI read the feed completed by the screen's own dated close (the
  // orbit fix, 4 Dec 2026); the pivots in the strip keep the raw feed, whose verified-OHLC rule is its own.
  const feed=useMemo(()=>withScreenClose(data,facts?.price,facts?.asOf ?? null),[data,facts?.price,facts?.asOf]);
  const all=useMemo(()=>chartBars(feed,snapshotDay,period),[feed,snapshotDay,period]);
  const bars=all.slice(-count), ma=averageAt(all,20).slice(-count);
  const d200=useMemo(()=>{
    const days=chartBars(feed,snapshotDay,'daily'), avg=averageAt(days,200);
    return new Map(days.map((d,i)=>[d.t,avg[i]]));
  },[feed,snapshotDay]);
  const dailyMa=bars.map(b=>d200.get(b.t)??null);
  const rsi=rsiAt(all).slice(-count);
  const last=bars.at(-1);
  const changes=last&&bars.length>1?(last.close/bars[0].close-1)*100:null;
  const units=period==='daily'?'sessions':period==='weekly'?'weeks':'months';
  /* The averages and the RSI are always computed and handed to the chart; whether they are
     drawn is the chart's Options choice (§8.7). The view's kept average/ma200/showRsi choices
     from before the Options control existed seed the first defaults, so a reader who had an
     average on keeps it the first time they meet the control. */
  const overlays:ChartOverlay[]=[
    {id:'ma20',label:'20-period average',values:ma},
    {id:'ma200',label:'200-day average',values:dailyMa},
  ];
  const defaultLayers=[...(average?['ma20']:[]),...(ma200?['ma200']:[]),...(showRsi?['rsi']:[])];
  return <>
    {facts && <CompanyPriceStrip sym={sym} facts={facts} snapshotDay={snapshotDay} chart={data} loadError={error} />}
    <figure className="panel alpha-price" aria-label={`Price history for ${sym}`}>
    <header className="ap-head">
      <div><p className="ap-label">Historical price · NSE</p><h2 className="t-heading">Price history</h2></div>
      {last&&<div className="ap-last"><strong>{fmt(last.close)}</strong><span className="asof">Last included · {day(last.t)}</span></div>}
    </header>
    <div className="ap-controls">
      <div className="ap-switch" role="group" aria-label="Candle period">{periods.map(([p,label])=><button key={p} type="button" aria-pressed={period===p} onClick={()=>updateView({period:p,count:DEFAULT_WINDOW[p]})}>{label}</button>)}</div>
      <label className="ap-range"><span>Window</span><select value={count} onChange={e=>updateView({count:Number(e.target.value)})}>{WINDOWS[period].map(n=><option key={n} value={n}>{n} {units}</option>)}</select></label>
    </div>
    {error?<div className="ap-message" role="status">Price history could not load. <button className="btn" type="button" onClick={()=>setRetry(r=>r+1)}>Try again</button></div>
    :!data?<p className="ap-message" role="status">Loading price history…</p>
    :!last?<p className="ap-message" role="status">Not enough dated prices for this period. Try Daily.</p>
    :<>
      <SeriesChart
        labels={bars.map(b=>day(b.t))}
        values={bars.map(b=>b.close)}
        seriesLabel="Close"
        candles={bars.map(b=>(b.candle?{o:b.candle.open,h:b.candle.high,l:b.candle.low,c:b.close}:null))}
        mode={view.kind}
        onModeChange={m=>updateView({kind:m})}
        overlays={overlays}
        rsi={rsi}
        defaultLayers={defaultLayers}
        layersKey="alpha-chart-layers-v1"
        rsiAbsence="Not enough dated bars for RSI (14)."
        formatValue={fmt}
        floorZero
        changePct
        ariaLabel={`${sym} ${period} ${view.kind}, ${bars.length} ${units} through ${day(last.t)}`}
      />
      <div className="ap-foot">{changes!=null&&<span className="asof">Window change: {pct(changes)}</span>}</div>
      {!dailyMa.some(v=>v!=null)&&<p className="asof">At least 200 completed daily closes are needed for the 200-day average.</p>}
      {!ma.some(v=>v!=null)&&<p className="asof">At least 20 dated {units} are needed for the average.</p>}
    </>}
    <figcaption className="asof">Yahoo Finance historical bars, not an official NSE closing feed. Weekly and monthly bars use completed daily prices through the last date shown; the latest period may still be in progress. Where Yahoo’s newest bar is still unfilled, the last close is the published screen’s, on the screen’s date. The averages and the RSI are computed from the closes drawn here.</figcaption>
  </figure></>;
}

import { useEffect, useMemo, useState } from 'react';
import type { ChartFeed } from '../lib/chart-periods.ts';
import { priceSets } from '../lib/price-sets.ts';
import '../styles/price-chart.css';
import CompanyPriceStrip, { type PriceFacts } from './CompanyPriceStrip.tsx';
import { priceFor, usePriceState } from './useLiveQuote.ts';
import PositionSummary, { OpenTrades, usePositionLayers, usePositions } from '@askakshay/ui/components/PositionSummary.tsx';
import PowerChart from '@askakshay/ui/components/PowerChart.tsx';

/* The company chart is the family's one chart (packages/ui power-chart.ts): line first, candles as a choice, one month to the
   whole life since listing. The strip above it keeps its own two-year daily feed, because its pivots need a verified, completed
   session with the time it was observed; the chart reads the packed history. */
const POSITION_LAYERS={markersLabel:'Paper buys and sells',defaultLayers:['levels','markers']};
export default function PriceChart({sym,snapshotDay,facts}:{sym:string;snapshotDay:string|null;facts?:PriceFacts}){
  const [data,setData]=useState<ChartFeed|null>(null), [error,setError]=useState(false);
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
  },[sym]);
  const load=useMemo(()=>priceSets(sym,facts?.price,facts?.asOf),[sym,facts?.price,facts?.asOf]);
  const live=priceFor(usePriceState(),sym,facts?.price??null,facts?.asOf);
  const pos=usePositions(sym), layers=usePositionLayers(pos.list);
  return <>
    {facts && <CompanyPriceStrip sym={sym} facts={facts} snapshotDay={snapshotDay} chart={data} loadError={error} />}
    <figure className="panel alpha-price" aria-label={`Price history for ${sym}`}>
      <header className="ap-head"><div><p className="ap-label">Historical price · NSE</p><h2 className="t-heading">Price history</h2></div></header>
      <OpenTrades state={pos} live={live} />
      <PowerChart name={sym} load={load} live={live} range="MAX" hours {...layers} {...POSITION_LAYERS} layersKey="alpha-chart-layers-v1" styleKey="alpha-chart-style-v1" />
      <PositionSummary state={pos} live={live} />
    </figure></>;
}

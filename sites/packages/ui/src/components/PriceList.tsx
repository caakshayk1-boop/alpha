import {useState} from 'react';
import {quoteStamp} from '../nse-quotes.mjs';
import {money, percent, plainDay, prefix, priceLine, type CloseRow, type MarketState} from './price-list.ts';
import './price-list.css';

export function PriceChoice({close,change}:{close:boolean;change:(value:boolean)=>void}) {
  return <div className="q-choice" role="group" aria-label="Stock prices">
    <span className="q-switch"><button type="button" aria-pressed={!close} onClick={()=>change(false)}>Current</button>
    <button type="button" aria-pressed={close} onClick={()=>change(true)}>Last close</button></span>
    <small>{close?'Published prices · see dates':'Yahoo Finance · delayed · day move'}</small>
  </div>;
}
export function PriceList({rows,state,close=false,limit=4}:{rows:CloseRow[]; state?:MarketState|null; close?:boolean; limit?:number}) {
  const [all,setAll]=useState(false);
  if (!rows.length) return null;
  const fold=rows.length>limit+1;
  return <><ul className="q-list" aria-label="Stock prices">{(fold&&!all?rows.slice(0,limit):rows).map(row=>{
    const x=priceLine(row,state,close);
    return <li key={x.sym}><b>{x.sym}</b><strong>{money(x.price)}</strong>
      <span data-dir={(x.move??0)>0?'up':(x.move??0)<0?'down':undefined}>{percent(x.move)}</span>
      <small>{x.t ? prefix(state?.phase)+' · '+quoteStamp(x.t) : x.day&&x.price?'Close · '+plainDay(x.day) : !close && state && !state.checkedAt ? 'Checking prices…':'No dated price'}</small>
    </li>;
  })}</ul>
  {fold&&<button type="button" className="q-more" aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Show fewer':`Show all ${rows.length}`}</button>}</>;
}

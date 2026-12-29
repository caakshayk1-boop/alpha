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
/* 29 Dec 2026 (owner: "information in nutshells … smarter"): one line a name, its day move drawn as a bar from the middle, and the
   prices' basis said once under the list instead of under every name. A name on a different basis from the rest says so on its row. */
export function PriceList({rows,state,close=false,limit=5}:{rows:CloseRow[]; state?:MarketState|null; close?:boolean; limit?:number}) {
  const [all,setAll]=useState(false);
  if (!rows.length) return null;
  const fold=rows.length>limit+1;
  const lines=rows.map(row=>priceLine(row,state,close));
  const shown=fold&&!all?lines.slice(0,limit):lines;
  const max=Math.max(2,...lines.map(x=>Math.abs(x.move??0)));
  const live=lines.filter(x=>x.t); const newest=live.length?Math.max(...live.map(x=>x.t as number)):null;
  const days=[...new Set(lines.filter(x=>!x.t&&x.day&&x.price).map(x=>x.day as string))];
  const basis=newest ? `${prefix(state?.phase)} · ${quoteStamp(newest)}${live.length<lines.length?` · ${lines.length-live.length} at a close`:''}`
    : days.length ? `Close · ${days.map(plainDay).join(', ')}` : !close && state && !state.checkedAt ? 'Checking prices…' : 'No dated price';
  return <><ul className="q-list q-rows" aria-label="Stock prices">{shown.map(x=>{
    const w=x.move==null?0:Math.min(50,(Math.abs(x.move)/max)*50);
    const odd=!!newest&&!x.t;
    return <li key={x.sym}><b>{x.sym}{odd&&<small className="q-tag">{x.day&&x.price?'close':'no price'}</small>}</b>
      <svg className="q-bar" aria-hidden="true"><line x1="50%" x2="50%" y1="0" y2="100%" />{w>0&&<rect x={(x.move??0)>=0?'50%':`${(50-w).toFixed(2)}%`} width={`${w.toFixed(2)}%`} y="3" height="6" rx="2" data-dir={(x.move??0)>0?'up':'down'} />}</svg>
      <strong>{money(x.price)}</strong>
      <span data-dir={(x.move??0)>0?'up':(x.move??0)<0?'down':undefined}>{percent(x.move)}</span>
    </li>;
  })}</ul>
  <p className="q-basis">{basis}</p>
  {fold&&<button type="button" className="q-more" aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Show fewer':`Show all ${rows.length}`}</button>}</>;
}

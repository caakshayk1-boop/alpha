import { priceDay, SYM, type Screen } from '@askakshay/data';

export const EDITION_RULES = {
  eligibility: 'The screen marks the company as liquid, its last price matches this edition’s session, and it has a positive price and both moving averages plus valid 1-week, 1-month and 3-month price returns.',
  aligned: 'Close above the 50-day average, 50-day above the 200-day, and positive 1-month and 3-month returns.',
  emerging: 'Close above the 50-day average but at or below the 200-day, with both 1-week and 1-month returns positive.',
  order: 'By 1-month return, then 1-week return, then ticker. Up to three are shown.',
} as const;
export type EditionCandidate = {
  sym:string; name:string; sector:string|null; price:number; sma50:number; sma200:number;
  week:number; month:number; threeMonths:number;
};
const positive = (n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>0;
const validReturn = (n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>-100;
const ticker = (x:unknown)=>typeof x==='string'&&SYM.test(x)?x.toUpperCase():null;

export function dailyEdition(screen:Screen, through:string) {
  const snapshot=priceDay(screen.breadth?.as_of);
  const validatedThrough=priceDay(through);
  const asOf=snapshot&&validatedThrough&&snapshot<=validatedThrough?snapshot:null;
  const coverage={screened:screen.rows.length, ambiguous:0, date:0, liquidity:0, metrics:0, eligible:0};
  let aligned=0;
  const emerging:EditionCandidate[]=[];
  if(asOf) {
    const occurrences=new Map<string,number>();
    for(const row of screen.rows){const sym=ticker(row.sym);if(sym)occurrences.set(sym,(occurrences.get(sym)??0)+1);}
    for(const row of screen.rows){
      const sym=ticker(row.sym);
      if(!sym||occurrences.get(sym)!==1){coverage.ambiguous++;continue;}
      if(priceDay(row.last_date)!==asOf||row.stale===true){coverage.date++;continue;}
      if(row.liquid!==true){coverage.liquidity++;continue;}
      const {price,sma50,sma200,r1w,r1m,r3m}=row;
      if(!positive(price)||!positive(sma50)||!positive(sma200)||!validReturn(r1w)||!validReturn(r1m)||!validReturn(r3m)){
        coverage.metrics++;continue;
      }
      coverage.eligible++;
      if(price>sma50&&sma50>sma200&&r1m>0&&r3m>0)aligned++;
      if(price>sma50&&price<=sma200&&r1w>0&&r1m>0)emerging.push({
        sym,name:typeof row.name==='string'&&row.name.trim()||sym,
        sector:typeof row.sector==='string'&&row.sector.trim()||null,
        price,sma50,sma200,week:r1w,month:r1m,threeMonths:r3m,
      });
    }
  }
  emerging.sort((a,b)=>b.month-a.month||b.week-a.week||(a.sym<b.sym?-1:a.sym>b.sym?1:0));
  return {asOf,waitingFor:asOf&&validatedThrough&&asOf<validatedThrough?validatedThrough:null,coverage,aligned,
    emergingCount:emerging.length,watch:emerging.slice(0,3)};
}

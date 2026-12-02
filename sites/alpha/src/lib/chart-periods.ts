import { completedDailySeries, type DailyChart } from './daily-chart.ts';
export type Period = 'daily' | 'weekly' | 'monthly';
export type ChartFeed = DailyChart & { interval?: string; o?: unknown[]; h?: unknown[]; l?: unknown[] };
export type Bar = { key: string; t: number; close: number; candle: { open: number; high: number; low: number } | null };
const positive = (v:unknown): v is number => typeof v==='number' && Number.isFinite(v) && v>0;
const istDay=(t:number)=>new Date((t+19800)*1000).toISOString().slice(0,10);
const periodKey=(day:string, period:Period)=>{
  if(period==='daily') return day;
  if(period==='monthly') return day.slice(0,7);
  const d=new Date(day+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));
  return d.toISOString().slice(0,10);
};
export function chartBars(data:ChartFeed|null,snapshot:string|null,period:Period,now=Date.now()):Bar[]{
  if(!data || (data.interval && data.interval!=='1d')) return [];
  const {t,c}=completedDailySeries(data,snapshot,now);
  const source=new Map<number,number>();
  data.t.forEach((t,i)=>{if(typeof t==='number' && positive(data.c[i]) && !source.has(t))source.set(t,i);});
  const bars:Bar[]=[];
  t.forEach((stamp,i)=>{
    const k=source.get(stamp)!, close=c[i], o=data.o?.[k], h=data.h?.[k], l=data.l?.[k];
    const candle=positive(o)&&positive(h)&&positive(l)&&l<=Math.min(o,close)&&h>=Math.max(o,close)?{open:o,high:h,low:l}:null;
    const key=periodKey(istDay(stamp),period), prior=bars.at(-1);
    if(period==='daily'||prior?.key!==key) bars.push({key,t:stamp,close,candle});
    else {
      prior.t=stamp;prior.close=close;
      if(prior.candle&&candle){prior.candle.high=Math.max(prior.candle.high,candle.high);prior.candle.low=Math.min(prior.candle.low,candle.low);}
      else prior.candle=null;
    }
  });
  // The start of a requested history window need not include an entire week/month.
  return period==='daily'?bars:bars.slice(1);
}
export function averageAt(bars:readonly Bar[],span:number){
  let sum=0;
  return bars.map((b,i)=>{sum+=b.close;if(i>=span)sum-=bars[i-span].close;return i>=span-1?sum/span:null;});
}

/** Wilder RSI over the selected bar interval; a perfectly flat series is neutral. */
export function rsiAt(bars:readonly Bar[],span=14):(number|null)[]{
  const values:(number|null)[]=bars.map(()=>null);
  if(!Number.isInteger(span)||span<1||bars.length<=span)return values;
  let up=0,down=0;
  const scale=()=>up===0&&down===0?50:down===0?100:100-100/(1+up/down);
  for(let i=1;i<bars.length;i++){
    const d=bars[i].close-bars[i-1].close;
    if(i<=span){
      up+=Math.max(0,d)/span;down+=Math.max(0,-d)/span;
      if(i===span)values[i]=scale();
    }else{
      up=(up*(span-1)+Math.max(0,d))/span;down=(down*(span-1)+Math.max(0,-d))/span;
      values[i]=scale();
    }
  }
  return values;
}

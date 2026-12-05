import { completedDailySeries, type DailyChart } from './daily-chart.ts';
import { smaAt, rsiAt as sharedRsiAt } from '@askakshay/ui/chart-series';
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

/** The orbit's last bar, from the screen itself (4 Dec 2026). Yahoo's daily series regularly carries the
 *  newest session's bar with its close still null — the print exists (it is the screen's price) but the
 *  bar is unfilled — and the chart path drops such bars, so the orbit trailed the published screen by a
 *  session while the rest of the page read the screen's own close. When the screen's dated close is
 *  newer than the feed's last bar, it is appended as a close-only bar (no candle: the screen publishes
 *  no open/high/low for it), stamped at the 09:15 IST open the way Yahoo stamps NSE daily bars. A bar
 *  the feed already carries for that day is never overwritten, and a feed newer than the screen is
 *  left exactly as it came. */
export function withScreenClose(data: ChartFeed | null, price: unknown, day: string | null): ChartFeed | null {
  if (!data || !Array.isArray(data.t) || !Array.isArray(data.c)) return data;
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return data;
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return data;
  let lastDay = '';
  for (const t of data.t) if (typeof t === 'number' && Number.isFinite(t) && t > 0) { const d = istDay(t); if (d > lastDay) lastDay = d; }
  if (!lastDay || lastDay >= day) return data;
  const t = Date.parse(`${day}T03:45:00.000Z`) / 1000;
  if (!Number.isFinite(t)) return data;
  return { ...data, t: [...data.t, t], c: [...data.c, price] };
}

/** The averages and the RSI are the family's one mathematics (packages/ui chart-series, 5 Dec 2026):
 *  these keep their bar-shaped signatures for the chart's callers, and the values are the shared
 *  module's, identical by construction — the delegation is pinned by chart-periods.test.ts. */
export function averageAt(bars:readonly Bar[],span:number){
  return smaAt(bars.map((b)=>b.close),span);
}

/** Wilder RSI over the selected bar interval; a perfectly flat series is neutral. */
export function rsiAt(bars:readonly Bar[],span=14):(number|null)[]{
  return sharedRsiAt(bars.map((b)=>b.close),span);
}

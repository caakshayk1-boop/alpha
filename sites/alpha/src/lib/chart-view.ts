import type { Period } from './chart-periods.ts';
import { saveVerified } from '@askakshay/ui/storage';

export const CHART_VIEW_KEY = 'alpha-company-chart-v1';
export const WINDOWS: Record<Period, readonly number[]> = {daily:[30,60,120],weekly:[13,26,52],monthly:[6,12,24]};
export const DEFAULT_WINDOW: Record<Period, number> = {daily:60,weekly:26,monthly:12};
export interface ChartView { period: Period; count: number; kind: 'line' | 'candles'; average: boolean; ma200: boolean; showRsi: boolean }

export function chartView(input: unknown): ChartView {
  const x = (input && typeof input === 'object' && !Array.isArray(input) ? input : {}) as Record<string,unknown>;
  const period = x.period === 'weekly' || x.period === 'monthly' ? x.period : 'daily';
  const count = typeof x.count === 'number' && WINDOWS[period].includes(x.count) ? x.count : DEFAULT_WINDOW[period];
  return {period,count,kind:x.kind==='candles'?'candles':'line',average:x.average===true,ma200:x.ma200===true,showRsi:x.showRsi===true};
}
export function readChartView(storage: Pick<Storage,'getItem'>): ChartView {
  try { const v=JSON.parse(storage.getItem(CHART_VIEW_KEY) ?? 'null'); return chartView(v?.version===1?v.view:null); }
  catch { return chartView(null); }
}
export function saveChartView(storage: Pick<Storage,'getItem'|'setItem'>, view: ChartView): void {
  saveVerified(CHART_VIEW_KEY, JSON.stringify({version:1,view:chartView(view)}), storage); /* preference is optional; the chart stays interactive */
}

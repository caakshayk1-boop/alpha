/** Alpha rotation: dated, trailing price returns minus the Nifty 50; never flows or forecasts. */
export type RotationFeed = { generated?: string; dates?: unknown[]; nifty?: unknown[]; groups?: Record<string, { close?: unknown[]; members?: unknown[]; real_index?: boolean }> };
export type RotationGroup = { name: string; source: 'nse' | 'alpha' | 'unknown'; size: number };
/** [4-week relative pp, 13-week relative pp, group 4-week price %, group 13-week price %] */
export type RotationPoint = [number, number, number, number];
export type RotationFrame = {
  date: string; from4: string; from13: string; n4: number; n13: number; points: (RotationPoint | null)[];
};
export type Rotation = { publicationDay: string | null; withheld: string[]; groups: RotationGroup[]; frames: RotationFrame[]; limit: number; coreLimit: number };

const WEEK = 7 * 86400_000;
const valid = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
  && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const weekBefore = (d: string, w: number) => new Date(Date.parse(d) - w * WEEK).toISOString().slice(0, 10);
const level = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const returnOf = (end: unknown, start: unknown) => {
  if (!level(end) || !level(start)) return null;
  const n = (end / start - 1) * 100;
  return Number.isFinite(n) ? n : null;
};
const r2 = (v: number) => Math.round(v * 100) / 100 || 0;
const folder = / \(alpha group index\)$/;

export function buildRotation(feed: RotationFeed | null, buildDay: string): Rotation {
  const generation = typeof feed?.generated === 'string' ? feed.generated.slice(0, 10) : null;
  const publicationDay = valid(generation) && valid(buildDay) && generation <= buildDay ? generation : null;
  const data = feed?.groups && typeof feed.groups === 'object' && !Array.isArray(feed.groups) ? Object.entries(feed.groups) : [];
  const groups: RotationGroup[] = data.map(([name, g]) => ({
    name: name.replace(folder, ''),
    source: folder.test(name) || g?.real_index === false ? 'alpha' : g?.real_index === true ? 'nse' : 'unknown',
    size: Array.isArray(g?.members) ? new Set(g.members.filter((v) => typeof v === 'string' && v.trim().length)).size : 0,
  }));
  const dates = feed?.dates, bench = feed?.nifty;
  const empty = (withheld: string[] = []): Rotation => ({ publicationDay, withheld, groups, frames: [], limit: 2, coreLimit: 2 });
  if (!publicationDay || !Array.isArray(dates) || !Array.isArray(bench) || dates.length !== bench.length
    || !dates.every(valid)) return empty();
  if (!dates.every((d, i) => new Date(d).getUTCDay() === 5 && (i === 0 || d > dates[i - 1]))) return empty();
  const ids = new Map(dates.map((x, i) => [x, i]));
  // The exporter labels all periods with a Friday. A point whose Friday hasn't passed on the publication date
  // may reflect an unfinished week. Its date is disclosed, never used in a comparison—even if the site is built later.
  const withheld = dates.filter(d => d >= publicationDay);
  const frames = dates.filter(d => d < publicationDay).slice(-8).reverse().flatMap((date): RotationFrame[] => {
    const from4 = weekBefore(date, 4), from13 = weekBefore(date, 13);
    const end = ids.get(date)!, f = ids.get(from4), s = ids.get(from13);
    if (f === undefined || s === undefined) return [];
    const n4 = returnOf(bench[end], bench[f]), n13 = returnOf(bench[end], bench[s]);
    if (n4 === null || n13 === null) return [];
    const points = data.map(([, g]): RotationPoint | null => {
      if (!Array.isArray(g?.close) || g.close.length !== dates.length) return null;
      const p4 = returnOf(g.close[end], g.close[f]), p13 = returnOf(g.close[end], g.close[s]);
      return p4 !== null && p13 !== null ? [r2(p4 - n4), r2(p13 - n13), r2(p4), r2(p13)] : null;
    });
    return [{ date, from4, from13, n4: r2(n4), n13: r2(n13), points }];
  });
  if (!frames.length) return empty(withheld);
  const magnitudes = frames.flatMap(x => x.points.flatMap(p => p ? [Math.abs(p[0]), Math.abs(p[1])] : [])).sort((a, b) => a - b);
  const nice = (largest: number) => {
    const step = largest > 25 ? 10 : largest > 8 ? 5 : largest > 3 ? 2 : 1;
    return Math.max(2, Math.ceil(largest * 1.12 / step) * step);
  };
  const limit = nice(magnitudes.at(-1) ?? 0);
  const coreLimit = nice(magnitudes[Math.floor(magnitudes.length * 0.95)] ?? 0);
  return { publicationDay, withheld, groups, frames, limit, coreLimit };
}

export const usable = (points: readonly (RotationPoint | null)[]) => points.filter(Boolean).length;
export const fits = (p: RotationPoint, limit: number) => Math.abs(p[0]) <= limit && Math.abs(p[1]) <= limit;
export const POINTS = { width: 620, height: 380, left: 31, top: 28, right: 595, bottom: 348 };
export function xy(point: RotationPoint, limit: number): [number, number] {
  const { left, top, right, bottom } = POINTS;
  return [r2(left + (point[1] + limit) / (2 * limit) * (right - left)),
    r2(bottom - (point[0] + limit) / (2 * limit) * (bottom - top))];
}
const one = (v: number) => Math.round(v * 10) / 10;
export const pp = (v: number) => `${one(v) > 0 ? '+' : one(v) < 0 ? '−' : ''}${Math.abs(one(v)).toFixed(1)} pp`;
export const pricePct = (v: number) => pp(v).replace(' pp', '%');
export function phaseKey(p: RotationPoint): 'ahead' | 'behind' | 'split' | 'flat' {
  const a = one(p[1]), b = one(p[0]);
  if (a === 0 || b === 0) return 'flat';
  if (a > 0 && b > 0) return 'ahead';
  if (a < 0 && b < 0) return 'behind';
  return 'split';
}
export function phase(p: RotationPoint): string {
  const a = one(p[1]), b = one(p[0]);
  if (a === 0 || b === 0) return 'Even on one or both spans';
  return a > 0 ? (b > 0 ? 'Ahead on both' : '13w ahead, 4w behind') : (b > 0 ? '13w behind, 4w ahead' : 'Behind on both');
}
/** A split between two horizons doesn't establish a week-to-week change. Directional words require
 * the prior Friday's comparable 4-week gap to move in the same direction at displayed precision. */
export function rotationReading(model:Rotation, frameIndex:number, group:number) {
  const frame=model.frames[frameIndex], p=frame?.points[group];
  if(!p)return {label:'Not comparable',clue:'No date-aligned returns for both spans.'};
  const state=phaseKey(p);
  if(state==='ahead')return {label:'Leading',clue:'Ahead of Nifty 50 on both spans.'};
  if(state==='behind')return {label:'Lagging',clue:'Behind Nifty 50 on both spans.'};
  if(state==='flat')return {label:'Even on a span',clue:'At least one gap rounds to zero.'};
  const shortAhead=one(p[0])>0;
  const horizons=shortAhead?'4w ahead, 13w behind.':'4w behind, 13w ahead.';
  const priorFrame=model.frames[frameIndex+1];
  const prior=priorFrame?.date===weekBefore(frame.date,1)?priorFrame.points[group]:null;
  const delta=prior?one(one(p[0])-one(prior[0])):0;
  if(shortAhead&&delta>0)return {label:'Improving',clue:horizons+' 4w gap gained '+pp(delta).slice(1)+' vs prior week.'};
  if(!shortAhead&&delta<0)return {label:'Weakening',clue:horizons+' 4w gap lost '+pp(delta).slice(1)+' vs prior week.'};
  return {label:'Mixed horizons',clue:horizons};
}
export const tone = (p: RotationPoint) => one(p[0]) > 0 ? 'up' : one(p[0]) < 0 ? 'down' : 'flat';
export const sourceName = (g: RotationGroup) => g.source === 'nse' ? 'NSE index' : g.source === 'alpha' ? `Alpha group · ${g.size} screened ${g.size === 1 ? 'name' : 'names'}` : 'Source type not declared';
export function ordered(model: Rotation, frame: RotationFrame, order: string) {
  return model.groups.map((_, i) => i).sort((a, b) => {
    const p = frame.points[a], q = frame.points[b];
    const name = () => model.groups[a].name.localeCompare(model.groups[b].name);
    if (!p || !q) return p ? -1 : q ? 1 : name();
    return order === 'name' ? name() : ((order === 'long' ? q[1] - p[1] : order === 'gap' ? Math.abs(q[0]) - Math.abs(p[0]) : q[0] - p[0]) || name());
  });
}
/** Current point and up to three strictly adjacent weekly observations; stop at the first missing point. */
export function trail(model: Rotation, frameIndex: number, group: number) {
  const values: { date: string; point: RotationPoint }[] = [];
  for (let i = frameIndex; i < Math.min(model.frames.length, frameIndex + 4); i++) {
    const frame = model.frames[i], point = frame.points[group];
    if (!point || (values.length && frame.date !== weekBefore(values.at(-1)!.date, 1))) break;
    values.push({ date: frame.date, point });
  }
  return values.reverse();
}

/** Plain-language reading of the already computed comparison; no new window or price calculation. */
export function explainRotation(point: RotationPoint | null | undefined, benchmark4: number) {
  if (!point) return 'There is no like-for-like comparison for this group this week. Choose another group or week.';
  const movement = (value: number) => {
    const v = one(value);
    return v === 0 ? 'was roughly flat' : `${v > 0 ? 'rose' : 'fell'} ${pricePct(Math.abs(v)).replace('+', '')}`;
  };
  const against = (value: number) => {
    const v = one(value);
    const gap = `${Math.abs(v).toFixed(1)} percentage ${Math.abs(v) === 1 ? 'point' : 'points'}`;
    return v === 0 ? 'was roughly even with the Nifty 50' : `finished ${gap} ${v > 0 ? 'ahead of' : 'behind'} the Nifty 50`;
  };
  return `Over 4 weeks, this group ${movement(point[2])} while the Nifty 50 ${movement(benchmark4)}. Over 13 weeks, it ${against(point[1])}.`;
}

export function quickRotationGroup(model: Rotation, frame: RotationFrame | undefined, view: 'leader' | 'mixed'): number | null {
  if (!frame) return null;
  const choice = ordered(model, frame, view === 'leader' ? 'short' : 'gap').find(i => {
    const p = frame.points[i];
    return p && (view === 'leader' ? one(p[0]) > 0 : phaseKey(p) === 'split');
  });
  return choice ?? null;
}

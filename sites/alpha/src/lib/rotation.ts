/** Alpha rotation: dated, trailing price returns minus the Nifty 50; never flows or forecasts. */
export type RotationFeed = { generated?: string; dates?: unknown[]; nifty?: unknown[]; groups?: Record<string, { close?: unknown[]; members?: unknown[]; real_index?: boolean }> };
export type RotationGroup = { name: string; source: 'nse' | 'alpha' | 'unknown'; size: number };
/** [4-week relative pp, 13-week relative pp, group 4-week price %, group 13-week price %] */
export type RotationPoint = [number, number, number, number];
export type RotationFrame = {
  date: string; from4: string; from13: string; n4: number; n13: number; points: (RotationPoint | null)[];
};
export type Rotation = { publicationDay: string | null; withheld: string[]; groups: RotationGroup[]; members: string[][]; frames: RotationFrame[]; limit: number; coreLimit: number };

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
  const members: string[][] = data.map(([, g]) => Array.isArray(g?.members)
    ? [...new Set(g.members.filter((v): v is string => typeof v === 'string' && v.trim().length > 0))] : []);
  const groups: RotationGroup[] = data.map(([name, g], i) => ({
    name: name.replace(folder, ''),
    source: folder.test(name) || g?.real_index === false ? 'alpha' : g?.real_index === true ? 'nse' : 'unknown',
    size: members[i].length,
  }));
  const dates = feed?.dates, bench = feed?.nifty;
  const empty = (withheld: string[] = []): Rotation => ({ publicationDay, withheld, groups, members, frames: [], limit: 2, coreLimit: 2 });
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
  return { publicationDay, withheld, groups, members, frames, limit, coreLimit };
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

/** The prior frame counts only when it is exactly one week earlier and the group is comparable in
 * both — the same adjacency rule the readings use. Anything else is "no prior week", never a guess. */
const priorPoint = (model: Rotation, frameIndex: number, group: number): RotationPoint | null => {
  const frame = model.frames[frameIndex], next = model.frames[frameIndex + 1];
  return frame && next && next.date === weekBefore(frame.date, 1) ? next.points[group] : null;
};

export type GapDelta = { delta: number; arrow: '▲' | '▼' | '—'; word: 'widening' | 'narrowing' | 'steady' };
/** Change in the 4-week gap since last week, at displayed precision. The word describes the gap's
 * distance from the Nifty line: a lead or a deficit that grew is "widening", one that shrank is
 * "narrowing", an unchanged distance is "steady" (a zero-crossing at equal distance reads steady). */
export function gapDelta(model: Rotation, frameIndex: number, group: number): GapDelta | null {
  const p = model.frames[frameIndex]?.points[group], prior = priorPoint(model, frameIndex, group);
  if (!p || !prior) return null;
  const now = one(p[0]), was = one(prior[0]), delta = one(now - was);
  const word = Math.abs(now) > Math.abs(was) ? 'widening' : Math.abs(now) < Math.abs(was) ? 'narrowing' : 'steady';
  return { delta, arrow: delta > 0 ? '▲' : delta < 0 ? '▼' : '—', word };
}

export type GapMoveWord = 'widening' | 'fading' | 'new' | 'steady' | 'deepening' | 'easing' | 'newly behind';
/** The verdict's movement word for one group: how its 4-week gap travelled since last week, in the
 * reader's words. "Lead" words apply ahead of the Nifty, "deficit" words behind it; crossing the
 * line in either direction is named as the crossing it is. */
export function gapMove(model: Rotation, frameIndex: number, group: number): { word: GapMoveWord; prior: number } | null {
  const p = model.frames[frameIndex]?.points[group], prior = priorPoint(model, frameIndex, group);
  if (!p || !prior) return null;
  const now = one(p[0]), was = one(prior[0]), delta = one(now - was);
  const word: GapMoveWord = delta === 0 ? 'steady'
    : was <= 0 && now > 0 ? 'new'
    : was >= 0 && now < 0 ? 'newly behind'
    : now > 0 ? (delta > 0 ? 'widening' : 'fading')
    : now < 0 ? (delta < 0 ? 'deepening' : 'easing')
    : was > 0 ? 'fading' : 'easing';
  return { word, prior: prior[0] };
}

/** One prose segment; `b` marks the figures and names the sentence is built from, so the page can
 * set them in bold without the template ever quoting a figure that is not in the model. */
export type Seg = { t: string; b?: boolean };
const seg = (t: string): Seg => ({ t });
const bold = (t: string): Seg => ({ t, b: true });

/** The verdict card's three sentences, generated from the frame and its prior week only. Every clause
 * is conditional on the data carrying it: no prior week, no movement sentence; no group ahead, no
 * "toward" clause. Price language only — this model describes relative prices, never money flows. */
export function verdictText(model: Rotation, frameIndex: number): { headline: Seg[]; detail: Seg[] | null; movement: Seg[] | null } | null {
  const frame = model.frames[frameIndex];
  if (!frame) return null;
  const idx = model.groups.map((_, i) => i).filter(i => frame.points[i]);
  if (!idx.length) return null;
  const gap = (i: number) => frame.points[i]![0];
  const ahead = idx.filter(i => one(gap(i)) > 0).sort((a, b) => gap(b) - gap(a));
  const behind = idx.filter(i => one(gap(i)) < 0).sort((a, b) => gap(a) - gap(b));
  const toward = ahead.slice(0, 2), away = behind.length ? behind[0] : null;
  const name = (i: number) => bold(model.groups[i].name);

  let headline: Seg[];
  if (toward.length && away !== null) {
    headline = [seg('Prices are rotating toward '), name(toward[0])];
    if (toward[1] !== undefined) headline.push(seg(' and '), name(toward[1]));
    headline.push(seg('; away from '), name(away), seg('.'));
  } else if (toward.length) {
    headline = [seg('Prices are rotating toward '), name(toward[0])];
    if (toward[1] !== undefined) headline.push(seg(' and '), name(toward[1]));
    headline.push(seg('.'));
  } else if (away !== null) {
    headline = [seg('No group is ahead of the Nifty over the last 4 weeks; prices are rotating away from '), name(away), seg('.')];
  } else {
    headline = [seg('No group is ahead of or behind the Nifty over the last 4 weeks — every gap rounds to even.')];
  }

  let detail: Seg[] | null = null;
  if (toward.length || away !== null) {
    detail = [seg('Over the last 4 weeks ')];
    if (toward.length) {
      detail.push(name(toward[0]), seg(' beat the Nifty by '), bold(pp(gap(toward[0]))));
      if (toward[1] !== undefined) detail.push(seg(' and '), name(toward[1]), seg(' by '), bold(pp(gap(toward[1]))));
    } else {
      detail.push(seg('no group beat the Nifty'));
    }
    if (away !== null) detail.push(seg('; '), name(away), seg(' fell '), bold(pp(gap(away))), seg(' behind'));
    detail.push(seg('.'));
  }

  const moves: Seg[][] = [];
  const moveClause = (i: number, kind: 'lead' | 'away'): Seg[] | null => {
    const mv = gapMove(model, frameIndex, i);
    if (!mv) return null;
    const was: Seg[] = [seg(' (was '), bold(pp(mv.prior)), seg(' last week).')];
    if (kind === 'lead') return [name(i), seg(`'s lead is ${mv.word}`), ...was];
    if (mv.word === 'deepening') return [name(i), seg("'s deficit is deepening"), ...was];
    if (mv.word === 'easing') return [name(i), seg("'s deficit is easing"), ...was];
    if (mv.word === 'newly behind') return [name(i), seg(' slipped behind this week'), ...was];
    return [name(i), seg("'s deficit is steady"), ...was];
  };
  for (const i of toward) { const c = moveClause(i, 'lead'); if (c) moves.push(c); }
  if (away !== null) { const c = moveClause(away, 'away'); if (c) moves.push(c); }
  const movement = moves.length ? moves.flatMap((m, i) => i ? [seg(' '), ...m] : m) : null;

  return { headline, detail, movement };
}

/** Where a point is plotted: inside the scale, its true position; outside it, clamped to the edge it
 * crosses, with the angle pointing out toward the true position (for the edge arrow). A comparable
 * group is never silently absent from the map — it stands at the edge, named, with its arrow. */
export function plotPos(p: RotationPoint, limit: number): { x: number; y: number; outside: boolean; angle: number } {
  const [tx, ty] = xy(p, limit);
  const { left, top, right, bottom } = POINTS;
  const x = Math.min(right, Math.max(left, tx)), y = Math.min(bottom, Math.max(top, ty));
  const outside = x !== tx || y !== ty;
  const angle = outside ? Math.round(Math.atan2(ty - y, tx - x) * 180 / Math.PI) : 0;
  return { x: r2(x), y: r2(y), outside, angle };
}

/** Where a dot's name goes: beside the dot, flipped to read inward near the left/right edges, and
 * offset vertically so the word never sits on its own dot. */
export function dotLabel(x: number, y: number): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } {
  const { left, top, right, bottom } = POINTS;
  const anchor = x > right - 150 ? 'end' : x < left + 150 ? 'start' : 'middle';
  const lx = anchor === 'end' ? x - 9 : anchor === 'start' ? x + 9 : x;
  const mid = (top + bottom) / 2;
  const ly = y < top + 26 ? y + 17 : y > bottom - 26 ? y - 10 : y > mid ? y + 16 : y - 10;
  return { x: r2(lx), y: r2(ly), anchor };
}

export type NameBucket = 'in' | 'out' | 'flat';
/** A group's bucket for the reader's-names join, in the page's own reading vocabulary: Leading and
 * Improving are rotating in; Lagging and Weakening are rotating out; anything else is going nowhere. */
export function rotationBucket(model: Rotation, frameIndex: number, group: number): NameBucket | null {
  if (!model.frames[frameIndex]?.points[group]) return null;
  const { label } = rotationReading(model, frameIndex, group);
  return label === 'Leading' || label === 'Improving' ? 'in'
    : label === 'Lagging' || label === 'Weakening' ? 'out' : 'flat';
}

export type FollowedName = { sym: string; group: number; bucket: NameBucket };
/** Join the reader's Desk follows (symbols, from their browser) to the rotation: group membership is
 * a partition in the published feed, so each followed name has exactly one group. A follow that is in
 * no group, or whose group has no reading this week, is counted as unmatched — never guessed at. */
export function rotationNames(model: Rotation, frameIndex: number, follows: readonly string[]):
  { matched: FollowedName[]; unmatched: number; counts: Record<NameBucket, number> } {
  const home = new Map<string, number>();
  model.members.forEach((list, gi) => { for (const sym of list) if (!home.has(sym)) home.set(sym, gi); });
  const matched: FollowedName[] = [];
  const counts: Record<NameBucket, number> = { in: 0, out: 0, flat: 0 };
  let unmatched = 0;
  for (const sym of new Set(follows)) {
    const gi = home.get(sym), bucket = gi === undefined ? null : rotationBucket(model, frameIndex, gi);
    if (gi === undefined || bucket === null) { unmatched++; continue; }
    matched.push({ sym, group: gi, bucket });
    counts[bucket]++;
  }
  return { matched, unmatched, counts };
}

export function quickRotationGroup(model: Rotation, frame: RotationFrame | undefined, view: 'leader' | 'mixed'): number | null {
  if (!frame) return null;
  const choice = ordered(model, frame, view === 'leader' ? 'short' : 'gap').find(i => {
    const p = frame.points[i];
    return p && (view === 'leader' ? one(p[0]) > 0 : phaseKey(p) === 'split');
  });
  return choice ?? null;
}

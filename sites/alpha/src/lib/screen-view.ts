export const SCREEN_VIEW_KEY = 'alpha-screen-view-v1';
// The old key is shared with Desk backups. Read its legacy single-object form but never write over it.
const LEGACY_SCREEN_KEY = 'alpha-screen-saved';
export const SCREEN_SORTS = ['comp', 'r1d', 'r1m', 'pe', 'roce', 'mcap'] as const;
type Sort = typeof SCREEN_SORTS[number];
type Size = '' | 'large' | 'mid' | 'small' | 'micro';
export interface ScreenView { sector: string; size: Size; sort: Sort; q: string; publishedOnly: boolean }
type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = Pick<Storage, 'getItem' | 'setItem'>;
const sizes = new Set<string>(['', 'large', 'mid', 'small', 'micro']);
const sorts = new Set<string>(SCREEN_SORTS);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;

export function screenView(input: unknown): ScreenView {
  const x = obj(input);
  return {sector: typeof x.sector === 'string' ? x.sector.trim().slice(0,80) : '',
    size: typeof x.size === 'string' && sizes.has(x.size) ? x.size as Size : '',
    sort: typeof x.sort === 'string' && sorts.has(x.sort) ? x.sort as Sort : 'comp',
    q: typeof x.q === 'string' ? x.q.slice(0,100) : '',
    publishedOnly: x.publishedOnly === true};
}
export function readScreenView(storage: ReadStorage): ScreenView | null {
  try {
    const raw = storage.getItem(SCREEN_VIEW_KEY);
    const entry = obj(raw === null ? null : JSON.parse(raw));
    if (entry.version === 1 && entry.view && typeof entry.view === 'object' && !Array.isArray(entry.view)) return screenView(entry.view);
  } catch { /* try the old browser format without changing either key */ }
  try {
    const old = obj(JSON.parse(storage.getItem(LEGACY_SCREEN_KEY) ?? 'null'));
    if ('sector' in old || 'size' in old || 'sort' in old) return screenView(old);
  } catch { /* disabled or invalid storage */ }
  return null;
}
export function saveScreenView(storage: WriteStorage, view: ScreenView): boolean {
  const data = JSON.stringify({version:1, view:screenView(view)});
  try { storage.setItem(SCREEN_VIEW_KEY, data); return storage.getItem(SCREEN_VIEW_KEY) === data; }
  catch { return false; }
}
const PARAMS = ['sector','size','sort','q','basis'];
export function initialScreenView(url: URLSearchParams, saved: ScreenView | null): ScreenView {
  if (!PARAMS.some(p=>url.has(p))) return saved ?? screenView(null);
  return screenView({sector:url.get('sector'),size:url.get('size'),sort:url.get('sort'),q:url.get('q'),publishedOnly:url.get('basis')==='published'});
}
export function screenViewParams(url: URLSearchParams, view: ScreenView) {
  const next = new URLSearchParams(url);
  for(const p of PARAMS) next.delete(p);
  if(view.sector)next.set('sector',view.sector);
  if(view.size)next.set('size',view.size);
  if(view.sort!=='comp')next.set('sort',view.sort);
  if(view.q)next.set('q',view.q);
  if(view.publishedOnly)next.set('basis','published');
  return next;
}

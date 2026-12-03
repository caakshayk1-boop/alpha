const fields = [['Quality','quality'],['Growth','growth'],['Trend','technical'],['Value','valuation']] as const;
export function scoreWeights(raw:unknown) {
  if (!raw || typeof raw!=='object' || Array.isArray(raw)) return null;
  const input=raw as Record<string,unknown>;
  const parts=fields.map(([label,key])=>({label,weight:input[key]}));
  if (!parts.every(p=>typeof p.weight==='number' && Number.isFinite(p.weight) && p.weight>0 && p.weight<=1)) return null;
  const valid=parts as {label:typeof fields[number][0];weight:number}[];
  return Math.abs(valid.reduce((sum,p)=>sum+p.weight,0)-1)<1e-8 ? valid : null;
}
export function screenUniverse(raw:unknown, count:number) {
  return typeof raw==='number' && Number.isSafeInteger(raw) && raw>=count && raw>0 ? raw : null;
}

// Upstream stock_screen.py _valuation_pass ranks strictly higher positive P/Es, not this symbol's history.
export function valuationComparison(rawScope:unknown, rawCount:unknown, percentile:unknown) {
  if (typeof percentile!=='number' || !Number.isFinite(percentile) || percentile<0 || percentile>100) return null;
  const pool=rawScope==='industry' ? 'the industry group' : rawScope==='universe' ? 'the broader screen' : 'its comparison group';
  const count=(rawScope==='industry' || rawScope==='universe') && typeof rawCount==='number' && Number.isSafeInteger(rawCount) && rawCount>=5 ? rawCount : null;
  return {pool,count,percentile};
}
export function legacyValuationCopy(text:unknown) {
  return typeof text==='string' && /(?:cheaper|expensive) than.*(?:peer|industry)|p\/?e percentile/i.test(text);
}

/** Only remaining shares move. Previously booked exits, modelled fees and
 * cash do not change. Use integer paise and require every row for totals. */
export type Position = {qty?:number|null; net?:number|null; mark?:number|null; price?:number|null; t?:number|null};
export function markTotal(rows:Position[]) {
  let covered=0, delta=0, pnl=0, oldest=Infinity, newest=0, completeNet=true;
  const positive=(n:number|null|undefined):n is number=>typeof n==='number' && Number.isFinite(n) && n>0;
  for(const {qty,mark,net,price,t} of rows) {
    if(!positive(qty) || !Number.isInteger(qty) || !positive(mark) || !positive(price) || !positive(t)) continue;
    covered++;
    delta+=Math.round(qty*(price-mark)*100);
    if(net==null || !Number.isFinite(net)) completeNet=false;
    else pnl+=Math.round(net*100);
    oldest=Math.min(t,oldest);newest=Math.max(t,newest);
  }
  const full=covered>0 && covered===rows.length;
  return {covered,count:rows.length,oldest:covered?oldest:null,newest:covered?newest:null,
    delta:full?delta/100:null,net:full&&completeNet?(pnl+delta)/100:null};
}

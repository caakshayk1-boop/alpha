import { screenForStatus } from './load.ts';
import { closeRow } from '@askakshay/ui/components/price-list.ts';
const screen=screenForStatus() as {as_of?:string;rows?:Array<{sym:string;price?:number;last_date?:string;r1d?:number;stale?:boolean}>}|null;
const companies=new Map((screen?.rows??[]).map(x=>[x.sym,x]));
export const lastClose=(sym:string)=>closeRow(sym,companies.get(sym),screen?.as_of);

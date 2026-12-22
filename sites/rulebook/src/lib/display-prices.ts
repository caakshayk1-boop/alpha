import { feedAvailable, loadFeed } from '@rb/feed.ts';
import { closeRow } from '@askakshay/ui/components/price-list.ts';
const feed=feedAvailable()?loadFeed():null;
export const lastClose=(sym:string)=>closeRow(sym,feed?.bySym.get(sym),feed?.asOf);

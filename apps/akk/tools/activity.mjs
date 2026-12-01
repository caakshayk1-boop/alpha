// Refresh only public, aggregate GitHub contribution data. No credentials required.
import {writeFile, rename} from 'node:fs/promises';
const user='caakshayk1-boop';
const response=await fetch(`https://github.com/users/${user}/contributions`,{signal:AbortSignal.timeout(20000)});
if(!response.ok)throw new Error(`GitHub returned ${response.status}; existing snapshot retained.`);
const html=await response.text();
const tips=new Map([...html.matchAll(/<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/g)].map(([,a,t])=>[a.match(/for="([^"]+)"/)?.[1],t.trim()]));
const days=[...html.matchAll(/<td\b([^>]*data-date="[^"]+"[^>]*)>/g)].map(([,a])=>{
 const attr=n=>a.match(new RegExp(`${n}="([^"]+)"`))?.[1];
 const tip=tips.get(attr('id'));const match=tip?.match(/^(No|[\d,]+) contributions? on/);
 if(!match)throw new Error('GitHub format changed; snapshot retained.');
 return {date:attr('data-date'),count:match[1]==='No'?0:Number(match[1].replaceAll(',','')),level:Number(attr('data-level'))};
}).sort((a,b)=>a.date.localeCompare(b.date));
if(days.length<350||days.length>372||new Set(days.map(d=>d.date)).size!==days.length||days.some(d=>!Number.isInteger(d.count)||!Number.isInteger(d.level)||d.level<0||d.level>4))throw new Error('Invalid calendar; snapshot retained.');
const total=days.reduce((sum,d)=>sum+d.count,0);
const stated=Number(html.match(/([\d,]+)\s+contributions\s+in the last year/)?.[1]?.replaceAll(',',''));
if(total!==stated)throw new Error('Calendar total does not reconcile; snapshot retained.');
const snapshot={user,source:`https://github.com/${user}`,updatedAt:new Date().toISOString(),total,days};
const path=new URL('../src/activity.json',import.meta.url);const temp=new URL('../src/activity.json.tmp',import.meta.url);
await writeFile(temp,JSON.stringify(snapshot,null,2)+'\n');await rename(temp,path);
console.log(`Saved ${days.length} days, ${total} contributions, ${snapshot.updatedAt}.`);

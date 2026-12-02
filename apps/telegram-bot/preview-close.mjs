// Read-only operator tool: no Worker, outbound requests, secrets or message.
import {readFileSync} from 'node:fs';
import {compose,digestFeeds,SLOTS} from './briefs.js';
import {archiveCloses} from './scorecard.js';
const [, , file, at]=process.argv;
const now=Date.parse(at || '');
if (!file || !Number.isFinite(now)) {
  console.error('Usage: node apps/telegram-bot/preview-close.mjs feeds.json 2026-12-02T10:30:00Z');
  process.exitCode=2;
} else {
  const f=JSON.parse(readFileSync(file,'utf8'));
  f.indexArchives={...(f.indexArchives || {}),...Object.fromEntries(Object.entries(f.indexCsv||{}).map(([date,text])=>[date,archiveCloses(text,date)]).filter(([,v])=>v))};
  console.log(compose(SLOTS.find(s=>s.id==='close'),digestFeeds(f,now),null,[],now).text);
}

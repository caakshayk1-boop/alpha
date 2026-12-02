import test from 'node:test';
import assert from 'node:assert/strict';
import {buildNewsDesk,eventSnapshot,focusStories,newsPeriod,newsUrl} from '../src/lib/news-desk.ts';
const now=Date.parse('2026-12-02T11:55:00Z');
const time=(hours:number)=>new Date(now-hours*3600000).toISOString();
const item=(r={})=>({title:'A dated story',source:'Publisher',published:time(1),link:'https://example.com/story?utm_source=rss',...r});
const event=(r={})=>({eventClusterId:'abc',headline:'Company quarterly results',publishedAt:time(3),canonicalUrl:'https://example.org/releases/1',sourceTitle:'Exchange',sourceTier:'primary',eventType:'Results',entities:[{sym:'TCS',confidence:.95},{sym:'FAKE',confidence:.45}],...r});
const snap=(events:unknown[])=>eventSnapshot({schema:'tripwire-news/1',status:'ok',lastSuccessfulAt:time(4),nextScheduledAt:time(3),events},now);
test('ignores undated, future or insecure publisher records and orders actual timestamps',()=>{
 const r=buildNewsDesk([item({title:'older',published:time(4),link:'https://example.com/old'}),item(),item({title:'future',published:time(-1)}),item({title:'fake',link:'javascript:a'}),item({title:'no zone',published:'2026-12-02T11:00:00'})],null,now);
 assert.deepEqual(r.map(x=>x.title),['A dated story','older']);
 assert.equal(newsUrl('https://user:pass@example.com'), '');
});
test('combines fixed known feeds and deduplicates tracking, clustered and repeated titles',()=>{
 const r=buildNewsDesk([item({title:'Company quarterly results',published:time(3)})],snap([event(),event({headline:'alternative',canonicalUrl:'https://example.org/dup'}),event({eventClusterId:'x',headline:'dup URL'})]),now);
 assert.equal(r.length,1);
 assert.equal(r[0].source,'Exchange');
 assert.deepEqual(r[0].symbols,['TCS']);
 assert.match(r[0].cue??'',/reporting period/);
});
test('focus never substitutes stale headlines or buy calls for current evidence',()=>{
 const e=snap([event({headline:'Top stock picks',eventClusterId:'promo',canonicalUrl:'https://example.com/promo'}),event({headline:'Old order',eventClusterId:'old',eventType:'Order',publishedAt:time(25),canonicalUrl:'https://example.com/old'}),event({headline:'Late prior-week filing',eventClusterId:'archive',publishedAt:time(175),canonicalUrl:'https://example.com/archive'}),event()]);
 const all=buildNewsDesk([],e,now);
 assert.equal(e?.overdue,true);
 assert.deepEqual(focusStories(all,now).map(x=>x.title),['Company quarterly results']);
 assert.deepEqual(all.map(x=>newsPeriod(x,now)),['fresh','fresh','week','older']);
});
test('cannot use fabricated producer schema or future last successful timestamp',()=>{
 assert.equal(eventSnapshot({schema:'unknown',events:[]},now),null);
 const e=eventSnapshot({schema:'tripwire-news/1',events:[],lastSuccessfulAt:time(-1),status:'ok'},now);
 assert.equal(e?.overdue,true);assert.equal(e?.at,null);
});

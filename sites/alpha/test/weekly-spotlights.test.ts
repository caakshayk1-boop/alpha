import test from 'node:test';
import assert from 'node:assert/strict';
import { NHPC_SPOTLIGHT, NHPC_SHARE_PCT, readSpotlights, spotlightHref, spotlightId } from '../src/lib/weekly-spotlights.ts';
import { briefHref, fileableStudies, readWeeklyEditions, studyBrief } from '../src/lib/study-brief.ts';

const at = Date.parse('2026-12-19T16:00:00Z');
const source = { title: 'Filing', url: 'https://publisher.example/report.pdf#page=7' };
const candidate = (week = '2026-12-12', sym = 'TEST') => ({
  week, sym, name: 'Test Business', sector: 'Services', published_at: week + 'T11:05:00Z',
  evidence_sha256: 'a'.repeat(64), edition_sha256: 'b'.repeat(64),
  title: 'What changes here?', summary: 'A dated summary.', evidence: 'A dated filing.', counterpoint: 'A limit.',
  metrics: [{ figure:'12%', context:'Growth, FY26', source },
    { figure:'7%', context:'Margin, FY26', source }, { figure:'₹50 cr', context:'Revenue, FY26', source }],
  checkpoint: { text: 'Read the next filing.', source },
});

test('weekly Spotlights sort by stable archive week; NHPC is an independent fallback', () => {
  const result = readSpotlights({ spotlights:[candidate(), candidate('2026-12-19')] }, at);
  assert.deepEqual(result.map(spotlightId), ['spotlight-2026-12-19', 'spotlight-2026-12-12']);
  assert.equal(result[0].edition_sha256, 'b'.repeat(64));
  assert.equal(spotlightHref(result[0]), '/reads/spotlight/2026-12-19/');
  assert.equal(spotlightId(NHPC_SPOTLIGHT), 'research-spotlight');
  assert.equal(spotlightHref(NHPC_SPOTLIGHT), '/reads/spotlight/nhpc-2026-12-03/');
  assert.equal(NHPC_SPOTLIGHT.evidence_sha256, undefined);
  assert.deepEqual(readSpotlights(null, at), []);
  assert.deepEqual(readSpotlights({spotlights:null}, at), []);
});

test('rejects malformed, ambiguous, held or future records instead of presenting them as issues', () => {
  const p = candidate();
  for (const x of [null, { ...p, week:'2026-12-11' }, { ...p, week:'2026-02-31' }, { ...p, published_at:'2027-01-01T10:00:00Z' },
      { ...p, published_at:'2026-12-11T17:00:00Z' }, { ...p, evidence_sha256: 'wrong' }, { ...p, edition_sha256: undefined },
      { ...p, metrics:[p.metrics[0]] }, { ...p, metrics:[p.metrics[0],p.metrics[0],p.metrics[0]] },
      { ...p, checkpoint:{text:'Unsafe link',source:{title:'Unknown',url:'javascript:alert(1)'}} },
      { ...p, checkpoint:{text:'Misleading host',source:{title:'Unknown',url:'https://trusted.example@evil.example/file'}} },
      { ...p, review:{editorial_hold:true} }]) assert.deepEqual(readSpotlights({spotlights:[x]},at), []);
  assert.deepEqual(readSpotlights({spotlights:[p,p]},at), []);
  const held = {week:p.week,studies:[{sym:p.sym,review:{status:'under_review'}}]};
  assert.deepEqual(readSpotlights({spotlights:[p],editions:[held]},at), []);
});

test('regular brief uses labelled figures, no charts or guesses from prose; holds suppress all claims',()=>{
  const study = {sym:'TEST',name:'Test Limited',facts:[
    'Return on capital employed: 20.1%', 'Operating cash flow: Rs 1,474 cr',
    'EBIT margin: 10%', 'EBIT margin: 20%', 'Free cash flow margin: about 7%',
    'Revenue growth, latest year: 0.0%', 'Unsupported: 15%'],
    study:'## In one line\nMakes a product.\n\n## What to watch next\n- **Next company filing** – Check it.\n- **Stop-loss level** – Not suitable for a research brief.'};
  assert.deepEqual(studyBrief(study),{held:false,excerpt:'Makes a product.',tiles:[
    {label:'Return on capital employed',figure:'20.1%'},
    {label:'Revenue growth, latest year',figure:'0.0%'},
    {label:'Operating cash flow',figure:'Rs 1,474 cr'},
  ],watch:['Next company filing']});
  assert.deepEqual(studyBrief({...study,review:{status:'under_review'}}),{held:true,excerpt:'',tiles:[],watch:[]});
  assert.deepEqual(studyBrief({sym:'TWO',name:'Sparse'}),{held:false,excerpt:'',tiles:[],watch:[]});
  assert.equal(studyBrief({...study,study:'## In one line\nA price target was offered.'}).excerpt,'');
});

test('print views preserve study archive scope and the existing ticker slug',()=>{
  const feed={editions:[
    {week:'2026-12-12',edition_sha256:'b'.repeat(64),studies:[{sym:'M&M',name:'Company'},null,{sym:'M&M',name:'duplicate'}]},
    {week:'2026-12-05',studies:[{sym:'OLD',name:'Company',corrected_on:'2026-12-10'},{sym:'OTHER',name:'No change'}]},
    {week:'bad',studies:[{sym:'BAD',name:'Bad'}]},
  ]};
  assert.equal(readWeeklyEditions(feed)[0].edition_sha256,'b'.repeat(64));
  assert.deepEqual(fileableStudies(feed).map(x=>[x.week,x.slug]),[['2026-12-12','M_M'],['2026-12-05','OLD']]);
  assert.equal(briefHref('2026-12-12','M&M'),'/reads/study/2026-12-12/M_M/');
});

test('the NHPC headline share is the computed value, in the summary and the note alike (A9)', () => {
  assert.ok(Math.abs(NHPC_SHARE_PCT - 60.7) < 0.05);
  assert.ok(NHPC_SPOTLIGHT.summary.startsWith('About 60.7%.'));
  assert.ok(NHPC_SPOTLIGHT.summary.includes('That equals 60.7% of the ₹1,117.29 crore increase'));
  assert.ok(NHPC_SPOTLIGHT.notes?.endsWith('= 60.7%.'));
  assert.ok(!NHPC_SPOTLIGHT.summary.includes('61%'));
});

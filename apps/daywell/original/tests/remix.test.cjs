const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('public/wellness/super.js','utf8');
const logic=src.slice(src.indexOf('function createRemix('),src.indexOf('function showBuilder('));
let result;const context={s:{},openJourney:j=>result=j};vm.createContext(context);vm.runInContext(logic,context);
let cases=0;
for(const time of [5,10,15,20,30])for(const energy of ['Low','Steady','High'])for(const goal of ['Balance','Move more','Find focus','Unwind'])for(const setting of ['Anywhere','At my desk','At home','Outdoors']){
  context.f=new Map(Object.entries({time,energy,goal,setting}));vm.runInContext('createRemix(f)',context);
  assert.equal(result.steps.reduce((n,x)=>n+x[2],0),time);
  assert.ok(result.steps.every(x=>Number.isInteger(x[2])&&x[2]>0));
  assert.ok(result.steps.every(x=>['move','focus','reset'].includes(x[0])));
  if(goal==='Unwind')assert.ok(result.steps.every(x=>x[0]==='reset'));
  if(energy==='Low')assert.ok(result.steps.filter(x=>x[0]==='reset').reduce((n,x)=>n+x[2],0)>=Math.ceil(time*.5));
  cases++;
}
const normalize=src.slice(src.indexOf('function normalizeV2('),src.indexOf('function showModal('));vm.runInContext(normalize,context);
context.s={name:'Old journal',days:{'2026-10-25':{water:250,move:10,reset:0,meals:[]}}};vm.runInContext('normalizeV2()',context);assert.equal(context.s.days['2026-10-25'].move,10);assert.equal(context.s.savedRoutines.length,0);assert.equal(context.s.groceries.length,0);
context.s={groceries:[null,{name:'Rice',done:true},{name:33}],savedRoutines:[{id:'bad',name:'Bad',steps:[['move','Move',-2,'No']]}],challenge:{type:'invalid',start:'bad'}};vm.runInContext('normalizeV2()',context);assert.equal(context.s.groceries.length,1);assert.equal(context.s.savedRoutines.length,0);assert.equal(context.s.challenge,null);
console.log('PASS: '+cases+' remix combinations; old journal preservation; malformed new-field normalization.');

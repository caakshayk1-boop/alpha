/* Validate stored and imported records before any rendering or migration. */
const TempoData = (() => {
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const fail=()=>{throw Error('Invalid Tempo backup')};
 function read(raw){
  if(raw===null)return null;if(typeof raw!=='string'||raw.length>5000000)fail();const v=JSON.parse(raw);
  function walk(x,depth=0){if(depth>15)fail();if(typeof x==='number'&&(!Number.isFinite(x)||Math.abs(x)>1e15))fail();if(typeof x==='string'&&(x.length>10000||/[<>\u0000]/.test(x)))fail();if(x&&typeof x==='object')for(const [k,val]of Object.entries(x)){if(['__proto__','constructor','prototype'].includes(k))fail();walk(val,depth+1)}}walk(v);
  if(!object(v)||!object(v.profile)||typeof v.profile.name!=='string'||v.profile.name.length>30||!['Beginner','Regular'].includes(v.profile.level)||typeof v.profile.goal!=='string'||!['None','Dumbbells'].includes(v.profile.equipment)||![2,3,4,5].includes(v.profile.days)||!Array.isArray(v.history)||!object(v.habits)||!object(v.ready))fail();
  if(![10,20,30].includes(v.ready.time)||!['Low','Steady','High'].includes(v.ready.energy)||!['Normal','Quiet'].includes(v.ready.mode))fail();
  for(const h of v.history)if(!object(h)||!/^\d{4}-\d{2}-\d{2}$/.test(h.day)||typeof h.title!=='string'||typeof h.feeling!=='string'||typeof h.minutes!=='number'||h.minutes<0||typeof h.seconds!=='number'||h.seconds<0)fail();
  for(const k of ['schedule','freestyle','learned','favorites','routines'])if(v[k]!==undefined&&!Array.isArray(v[k]))fail();
  for(const r of v.schedule||[])if(!object(r)||!/^\d+$/.test(r.id)||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)||!['move','work','rest'].includes(r.type)||typeof r.title!=='string'||typeof r.minutes!=='number'||r.minutes<1||r.minutes>240)fail();
  for(const k of ['answers','logs','prefs','targets'])if(v[k]!==undefined&&!object(v[k]))fail();
  for(const values of Object.values(v.habits))if(!Array.isArray(values)||values.some(x=>![0,1,2].includes(x)))fail();
  for(const log of Object.values(v.logs||{})){if(!object(log))fail();for(const [k,n]of Object.entries(log))if(!['steps','water','sleep','mind'].includes(k)||typeof n!=='number'||n<0)fail()}
  for(const [k,n]of Object.entries(v.targets||{}))if(!['steps','water','sleep','mind'].includes(k)||typeof n!=='number'||n<=0)fail();
  for(const r of v.routines||[])if(!object(r)||!/^\d+$/.test(r.id)||typeof r.name!=='string'||!Array.isArray(r.ids)||r.ids.some(x=>typeof x!=='string'||!/^[a-z]+$/.test(x)))fail();
  for(const k of ['freestyle','learned','favorites'])if((v[k]||[]).some(x=>typeof x!=='string'||!/^[a-z]+$/.test(x)))fail();
  if(v.program!==undefined&&v.program!==null&&(!object(v.program)||!['foundations','mobility','rhythm'].includes(v.program.id)||!Number.isInteger(v.program.week)||v.program.week<1||v.program.week>4))fail();
  if(v.adjustment!==undefined&&(typeof v.adjustment!=='number'||Math.abs(v.adjustment)>10))fail();
  return v;
 }
 return {read};
})();
if(typeof module!=='undefined')module.exports=TempoData;

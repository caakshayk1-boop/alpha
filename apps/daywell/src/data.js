export const KEY='daywell-v2';
export const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const fresh=()=>({version:2,revision:0,profile:{name:'',goal:'balance',minutes:5,energy:'steady',onboarded:false},days:{},plans:[],lastBackup:null});
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const number=(x,max)=>Number.isFinite(x)&&x>=0&&x<=max;
const string=(x,max)=>typeof x==='string'&&x.length<=max;
export function validDate(x){if(!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const d=new Date(x+'T12:00:00');return Number.isFinite(+d)&&dayKey(d)===x}
export function validate(s){
 if(!object(s)||s.version!==2||!Number.isSafeInteger(s.revision)||s.revision<0||!object(s.profile)||!object(s.days)||!Array.isArray(s.plans))throw Error('Not a Daywell backup.');
 const p=s.profile;if(!string(p.name,40)||!['balance','move','reset','nourish'].includes(p.goal)||![2,5,10,20].includes(p.minutes)||!['low','steady','high'].includes(p.energy)||typeof p.onboarded!=='boolean')throw Error('Invalid profile.');
 if(p.targets!==undefined&&(!object(p.targets)||!number(p.targets.sleep,24)||!number(p.targets.move,600)||!number(p.targets.water,10000)||!number(p.targets.reset,600)))throw Error('Invalid targets.');
 if(s.lastBackup!==null&&(!string(s.lastBackup,40)||!Number.isFinite(Date.parse(s.lastBackup))))throw Error('Invalid backup date.');
 if(Object.keys(s.days).length>20000||s.plans.length>5000)throw Error('Backup exceeds supported size.');
 for(const [date,d]of Object.entries(s.days)){
  if(!validDate(date)||!object(d)||!number(d.water,20000)||!number(d.move,1440)||!number(d.reset,1440)||!number(d.sleep,24)||!Number.isInteger(d.mood)||d.mood<0||d.mood>5||!string(d.note,3000)||!Array.isArray(d.meals)||d.meals.length>100||d.meals.some(m=>!string(m,120)))throw Error('Invalid journal entry.');
 }
 const ids=new Set();for(const e of s.plans){if(!object(e)||!string(e.id,80)||!e.id||ids.has(e.id)||!string(e.title,80)||!e.title.trim()||!validDate(e.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)||!Number.isInteger(e.minutes)||e.minutes<1||e.minutes>480||!['move','reset','focus','personal'].includes(e.type)||typeof e.done!=='boolean')throw Error('Invalid plan.');ids.add(e.id)}
 return s;
}
export function read(text){if(typeof text!=='string'||text.length>5_000_000)throw Error('Backup too large.');return validate(JSON.parse(text));}
export const emptyDay=()=>({water:0,move:0,reset:0,sleep:0,mood:0,note:'',meals:[]});
export function recommendation(p){if(p.goal==='nourish')return {kind:'nourish',minutes:2,title:'Notice a little nourishment',description:'Take a moment to remember a meal or snack. Notice what you enjoyed, without counting or judgment.'};const minutes=p.energy==='low'?2:p.minutes;const kind=p.goal==='reset'||p.energy==='low'?'reset':'move';return {kind,minutes,title:kind==='reset'?'A little breathing room':'Step into a softer pace',description:kind==='reset'?'Settle into a comfortable seat. Let your shoulders soften and breathe at your own pace.':'Take an easy walk or a comfortable seated movement break. There is nowhere you need to get to.'};}
export function migrate(old){
 if(!object(old)||!object(old.days))throw Error('Legacy backup not recognized.');const s=fresh();s.profile.name=typeof old.name==='string'?old.name.slice(0,40):'';s.profile.minutes=[2,5,10,20].includes(old.minutes)?old.minutes:5;s.profile.energy=['low','steady','high'].includes(old.energy?.toLowerCase())?old.energy.toLowerCase():'steady';s.profile.onboarded=true;
 for(const [date,d]of Object.entries(old.days)){if(!validDate(date)||!object(d))continue;const entry=emptyDay();for(const k of ['water','move','reset','sleep'])if(Number.isFinite(d[k]))entry[k]=d[k];entry.meals=Array.isArray(d.meals)?d.meals.map(m=>typeof m==='string'?m:m.name):[];entry.note=typeof d.note==='string'?d.note:'';entry.mood=Number.isInteger(d.mood)&&d.mood>=0&&d.mood<=5?d.mood:0;s.days[date]=entry;}return validate(s);
}

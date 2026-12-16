import {lastFinishedSession} from './calendar.mjs'

export const feeds={
 screen:'Alpha · Closing screen',bar:'Alpha · Index close',flows:'Tripwire · Fund flows',
 gate:'Tripwire · Market gate',daily:'Tripwire · Paper selections',book:'Tripwire · Paper marks',
 weekly:'Rulebook · Paper ledger',news:'Alpha · News',wire:'Tripwire · Wire'
}
export function freshness(key,status,asOf,now=Date.now()){
 if(status==='loading')return 'Checking…'
 if(status==='error')return asOf?'Unavailable · saved copy':'Unavailable'
 const ms=Date.parse(asOf)
 if(!Number.isFinite(ms))return 'Unavailable'
 const stale=['news','wire'].includes(key)?now-ms>86400000:asOf.slice(0,10)<lastFinishedSession(now)
 if(stale)return 'Stale'
 return status==='ok'?'Checked':'Saved edition'
}
export const schema='radar-research/1'
const symbol=s=>typeof s==='string'&&/^[A-Z0-9&-]{1,20}$/.test(s)
export function parseBackup(text){
 if(typeof text!=='string'||text.length>3000000)throw Error('Invalid file size')
 const value=JSON.parse(text)
 if(value?.schema!==schema||!Array.isArray(value.watch)||!value.notes||typeof value.notes!=='object'||Array.isArray(value.notes)||
    Object.keys(value).some(k=>!['schema','created','watch','notes'].includes(k)))throw Error('Invalid format')
 if(!value.watch.every(symbol)||new Set(value.watch).size!==value.watch.length||value.watch.length>5000||Object.keys(value.notes).length>5000)throw Error('Invalid symbols')
 for(const [s,v] of Object.entries(value.notes))if(!symbol(s)||typeof v!=='string'||v.length>1500)throw Error('Invalid notes')
 return {watch:value.watch,notes:value.notes}
}
export function replaceResearch(store,data,expected){
 const keys=['rd:saved','rd:notes']
 const target=[JSON.stringify(data.watch),JSON.stringify(data.notes)]
 const original=keys.map(k=>store.getItem(k))
 if(expected&&original.some((v,i)=>v!==expected[i]))throw Error('Changed in another tab')
 let writes=0
 try{
  for(let i=0;i<keys.length;i++){
   store.setItem(keys[i],target[i]);writes++
   if(store.getItem(keys[i])!==target[i])throw Error('Write not retained')
  }
 }catch(error){
  for(let i=writes-1;i>=0;i--){
   if(original[i]===null)store.removeItem(keys[i])
   else store.setItem(keys[i],original[i])
  }
  throw error
 }
}

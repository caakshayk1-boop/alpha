import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkExistingWorker,validateWorker} from '../tools/check-existing-worker.mjs';
const account='0'.repeat(32),token='mock';
const bindings=[...['BOT_TOKEN','OWNER_CHAT_ID','WEBHOOK_SECRET'].map(name=>({name,type:'secret_text'})),{name:'NOTES',type:'durable_object_namespace',class_name:'Notes'}];
const schedules={schedules:[{cron:'*/5 * * * *'}]};
test('preflight reads only fixed existing Worker endpoints',async()=>{
  const seen=[];
  await checkExistingWorker({account,token,get:async (url,options)=>{
    seen.push(url); assert.equal(options.method,undefined); assert.equal(options.redirect,'error');
    return Response.json({success:true,result:url.endsWith('/schedules')? schedules : {bindings}});
  }});
  assert.deepEqual(seen.map(s=>s.split('/scripts/')[1]).sort(),['askakshay-telegram/schedules','askakshay-telegram/settings']);
});
test('preflight blocks missing Worker or insufficient permissions',async()=>{
  for (const status of [403,404]) await assert.rejects(checkExistingWorker({account,token,get:async()=>new Response(null,{status})}),new RegExp(String(status)));
});
test('preflight blocks mismatched secrets, namespace and schedule',()=>{
  assert.throws(()=>validateWorker({bindings:bindings.slice(1)},schedules),/secret binding/);
  assert.throws(()=>validateWorker({bindings:[...bindings.slice(0,3),{...bindings[3],script_name:'other'}]},schedules),/Notes binding/);
  assert.throws(()=>validateWorker({bindings},{schedules:[{cron:'0 * * * *'}]}),/schedule differs/);
});

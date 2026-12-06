import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {circleAction} from '../../../lib/circles-service.mjs';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
export async function POST(request:Request){
 const origin=request.headers.get('origin');
 if(origin&&origin!==new URL(request.url).origin)return reply({error:'Cross-origin requests are not accepted.'},403);
 if(!request.headers.get('content-type')?.includes('application/json'))return reply({error:'JSON required.'},415);
 const user=await getChatGPTUser();if(!user)return reply({error:'Sign in with ChatGPT to use Circles.',signIn:'/signin-with-chatgpt?return_to=%2Fwellness%2Findex.html%23circles'},401);
 if(!env.DB)return reply({error:'Circles storage is unavailable. Your private journal is unaffected.'},503);
 try{const raw=await request.text();if(raw.length>12000)return reply({error:'Request is too large.'},413);const body=JSON.parse(raw);return reply(await circleAction(env.DB,user.userId,body));}
 catch(e:unknown){const err=e as {status?:number;message?:string};return reply({error:err.status?err.message:'Circles could not complete that request. Please retry.'},err.status||500)}
}

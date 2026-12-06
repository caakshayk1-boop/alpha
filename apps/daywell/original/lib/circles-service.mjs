export const fields=['move','reset','focus','water','sleep','meals'];
export class CircleError extends Error{constructor(message,status=400){super(message);this.status=status}}
const fail=(m,s=400)=>{throw new CircleError(m,s)};
const limits={move:1440,reset:1440,focus:1440,water:30000,sleep:24,meals:100};
export function policyOf(value){return Object.fromEntries(fields.map(k=>[k,value?.[k]===true]))}
export function filterSnapshot(value,policy){const out={};for(const k of fields)if(policy[k]===true&&Number.isFinite(value?.[k])&&value[k]>=0&&value[k]<=limits[k])out[k]=Math.round(value[k]*10)/10;return out}
async function hash(v){const a=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));return Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join('')}
function text(v,max){if(typeof v!=='string'||!v.trim()||v.trim().length>max)fail('Please enter a valid name.');return v.trim()}
const safeJson=v=>{try{return JSON.parse(v)}catch{return {}}};
export async function circleAction(db,uid,b){
 if(!uid)fail('Sign in to use Circles.',401);
 if(!b||typeof b!=='object')fail('Invalid request.');
 const one=(sql,...p)=>db.prepare(sql).bind(...p).first();
 const all=async(sql,...p)=>(await db.prepare(sql).bind(...p).all()).results;
 const run=(sql,...p)=>db.prepare(sql).bind(...p).run();
 const profile=await one('SELECT id,name FROM circle_people WHERE id=?',uid);
 if(b.action==='bootstrap')return {profile,circles:await all('SELECT c.id,c.name,c.owner,m.policy FROM circles c JOIN circle_members m ON m.circle=c.id WHERE m.user=? ORDER BY c.created DESC',uid)};
 if(b.action==='profile'){const name=text(b.name,30);await run('INSERT INTO circle_people (id,name) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name',uid,name);return {profile:{id:uid,name}}}
 if(!profile)fail('Choose a Circles display name first.');
 if(b.action==='create'){
  const n=await one('SELECT COUNT(*) AS n FROM circle_members WHERE user=?',uid);if(n.n>=10)fail('You can join up to ten circles.');
  const name=text(b.name,45),id=crypto.randomUUID(),token=crypto.randomUUID().replaceAll('-','');
  await db.batch([db.prepare('INSERT INTO circles (id,owner,name,invite_hash,created) VALUES (?,?,?,?,?)').bind(id,uid,name,await hash(token),Date.now()),db.prepare('INSERT INTO circle_members (circle,user,policy) VALUES (?,?,?)').bind(id,uid,JSON.stringify(policyOf({})))]);return {id,token};
 }
 if(b.action==='join'){
  if(typeof b.token!=='string'||!/^[a-f0-9]{32}$/.test(b.token))fail('That invite code is not valid.');
  const c=await one('SELECT id FROM circles WHERE invite_hash=?',await hash(b.token));if(!c)fail('That invite has expired or been replaced.',404);
  if(await one('SELECT user FROM circle_blocks WHERE circle=? AND user=?',c.id,uid))fail('This circle is not available to you.',403);
  const count=await one('SELECT COUNT(*) AS n FROM circle_members WHERE circle=?',c.id);if(count.n>=30&&!await one('SELECT user FROM circle_members WHERE circle=? AND user=?',c.id,uid))fail('This circle has reached its 30-person limit.');
  const n=await one('SELECT COUNT(*) AS n FROM circle_members WHERE user=?',uid);if(n.n>=10&&!await one('SELECT user FROM circle_members WHERE circle=? AND user=?',c.id,uid))fail('You can join up to ten circles.');
  await run('INSERT OR IGNORE INTO circle_members (circle,user,policy) VALUES (?,?,?)',c.id,uid,JSON.stringify(policyOf({})));return {id:c.id};
 }
 if(typeof b.circle!=='string')fail('Choose a circle.');
 const membership=await one('SELECT m.policy,c.owner,c.name FROM circle_members m JOIN circles c ON c.id=m.circle WHERE m.circle=? AND m.user=?',b.circle,uid);if(!membership)fail('This circle is not available to you.',403);
 const policy=policyOf(safeJson(membership.policy));
 if(b.action==='read'){
  const members=await all('SELECT p.id,p.name,CASE WHEN f.following IS NULL THEN 0 ELSE 1 END AS followed FROM circle_members m JOIN circle_people p ON p.id=m.user LEFT JOIN circle_follows f ON f.circle=m.circle AND f.following=m.user AND f.follower=? WHERE m.circle=? ORDER BY p.name',uid,b.circle);
  const rows=await all('SELECT p.id,p.user,p.day,p.payload,p.created,u.name,m.policy FROM circle_posts p JOIN circle_members m ON m.circle=p.circle AND m.user=p.user JOIN circle_people u ON u.id=p.user WHERE p.circle=? AND (p.user=? OR EXISTS (SELECT 1 FROM circle_follows f WHERE f.circle=p.circle AND f.follower=? AND f.following=p.user)) ORDER BY p.created DESC LIMIT 60',b.circle,uid,uid);
  return {id:b.circle,name:membership.name,owner:membership.owner,policy,members,posts:rows.map(p=>({id:p.id,user:p.user,name:p.name,day:p.day,created:p.created,values:filterSnapshot(safeJson(p.payload),policyOf(safeJson(p.policy)))})).filter(p=>Object.keys(p.values).length)};
 }
 if(b.action==='policy'){
  const next=policyOf(b.policy);const removes=fields.filter(k=>!next[k]).map(k=>`'$.${k}'`).join(',');
  const stmts=[db.prepare('UPDATE circle_members SET policy=? WHERE circle=? AND user=?').bind(JSON.stringify(next),b.circle,uid)];
  if(removes)stmts.push(db.prepare(`UPDATE circle_posts SET payload=json_remove(payload,${removes}) WHERE circle=? AND user=?`).bind(b.circle,uid));
  await db.batch(stmts);return {policy:next};
 }
 if(b.action==='follow'){
  if(typeof b.target!=='string'||b.target===uid||!await one('SELECT user FROM circle_members WHERE circle=? AND user=?',b.circle,b.target))fail('Choose a member of this circle.');
  if(b.enabled===true)await run('INSERT OR IGNORE INTO circle_follows (circle,follower,following) VALUES (?,?,?)',b.circle,uid,b.target);else await run('DELETE FROM circle_follows WHERE circle=? AND follower=? AND following=?',b.circle,uid,b.target);return {ok:true};
 }
 if(b.action==='post'){
  if(b.confirmed!==true)fail('Preview and confirm your shared update first.');
  if(typeof b.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.day)||!Number.isFinite(Date.parse(b.day)))fail('Invalid date.');
  const values=filterSnapshot(b.values,policy);if(!Object.keys(values).length)fail('Choose sharing fields and include at least one value.');
  await run('INSERT INTO circle_posts (id,circle,user,day,payload,created) VALUES (?,?,?,?,?,?) ON CONFLICT(circle,user,day) DO UPDATE SET payload=excluded.payload,created=excluded.created',crypto.randomUUID(),b.circle,uid,b.day,JSON.stringify(values),Date.now());return {ok:true};
 }
 if(b.action==='delete_post'){await run('DELETE FROM circle_posts WHERE id=? AND circle=? AND user=?',String(b.id),b.circle,uid);return {ok:true}}
 if(b.action==='rotate'){
  if(membership.owner!==uid)fail('Only the circle creator can change invitations.',403);
  const token=crypto.randomUUID().replaceAll('-','');await run('UPDATE circles SET invite_hash=? WHERE id=?',await hash(token),b.circle);return {token};
 }
 if(b.action==='leave'||b.action==='remove'){
  const target=b.action==='leave'?uid:b.target;
  if(target===membership.owner)fail('The creator must delete the circle instead of leaving.');
  if(b.action==='remove'&&membership.owner!==uid)fail('Only the creator can remove members.',403);
  if(typeof target!=='string')fail('Invalid member.');
  const stmts=[db.prepare('DELETE FROM circle_posts WHERE circle=? AND user=?').bind(b.circle,target),db.prepare('DELETE FROM circle_follows WHERE circle=? AND (follower=? OR following=?)').bind(b.circle,target,target),db.prepare('DELETE FROM circle_members WHERE circle=? AND user=?').bind(b.circle,target)];
  if(b.action==='remove')stmts.push(db.prepare('INSERT OR IGNORE INTO circle_blocks (circle,user) VALUES (?,?)').bind(b.circle,target));
  await db.batch(stmts);return {ok:true};
 }
 if(b.action==='delete_circle'){
  if(membership.owner!==uid)fail('Only the creator can delete a circle.',403);
  await db.batch(['circle_posts','circle_follows','circle_members','circle_blocks'].map(t=>db.prepare(`DELETE FROM ${t} WHERE circle=?`).bind(b.circle)).concat([db.prepare('DELETE FROM circles WHERE id=?').bind(b.circle)]));return {ok:true};
 }
 fail('Unknown action.');
}

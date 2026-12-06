import { z } from 'zod';
import {
  ItemSchema,
  ExtractionCandidateSchema,
  sameSyncVersion,
  SyncConflictError,
  type ExtractionCandidate,
  type Item,
  type SyncMetadata,
  type SyncOperation,
} from '@renewly/domain';
import { authClient } from './auth';
import { readCloudCache, writeCloudCache } from '../data/cloudCache';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

const RowSchema = z.object({ id:z.string().uuid(),title:z.string(),expires_at:z.string().nullable(),timezone:z.string(),amount_minor:z.number().nullable(),currency:z.string().nullable(),category:z.string().nullable(),provider:z.string().nullable(),reference_number:z.string().nullable(),renewal_cycle:z.string(),cycle_months:z.number().nullable(),anchor_day:z.number().nullable(),reminder_offsets:z.array(z.number()),status:z.string(),source:z.string(),notes:z.string().nullable(),updated_at:z.string() });
const EventSchema = z.object({item_id:z.string().uuid(),type:z.string(),occurred_at:z.string(),previous_date:z.string().nullable(),next_date:z.string().nullable()});
const profileProjection = 'timezone,reminder_minute,quiet_start,quiet_end,created_at';
const ProfileSchema = z.object({ timezone: z.string(), reminder_minute: z.number().int(), quiet_start: z.number().int(), quiet_end: z.number().int(), created_at: z.string().datetime({ offset: true }) }).strict();
export type CloudNotebook = { userId:string; items:Item[]; timezone:string; itemMetadata:Record<string,SyncMetadata>; profileMetadata:SyncMetadata; source:'server'|'cache'; stale:boolean };
export type MutationReceipt = { operationId:string; metadata:SyncMetadata|null };

function client(){if(!authClient) throw new Error('Configure Supabase before opening a cloud notebook.');return authClient;}
function metadata(updatedAt: string): SyncMetadata {
  const parsed = Date.parse(updatedAt);
  return { version: Number.isFinite(parsed) ? Math.max(0, parsed) : 0, updatedAt };
}
async function profileMetadata(profile: z.infer<typeof ProfileSchema>): Promise<SyncMetadata> {
  // Profiles have no updated_at column. Fingerprint the actual preferences
  // rather than inventing a server update timestamp or querying a missing field.
  // This is a pre-write comparison, not an atomic profile compare-and-swap.
  const digest = await digestStringAsync(CryptoDigestAlgorithm.SHA256, JSON.stringify([
    profile.timezone, profile.reminder_minute, profile.quiet_start, profile.quiet_end,
  ]));
  return { version: Number.parseInt(digest.slice(0, 13), 16), updatedAt: profile.created_at };
}
function itemFields(item: Item) {
  return {title:item.title,expires_at:item.expiresAt,timezone:item.timezone,amount_minor:item.amountMinor,currency:item.amountMinor===null?null:item.currency,category:item.category,provider:item.provider,reference_number:item.referenceNumber,renewal_cycle:item.renewalCycle,cycle_months:item.renewalCycle==='custom'?item.cycleMonths:null,anchor_day:item.expiresAt?item.anchorDay:null,reminder_offsets:item.reminderOffsets,status:item.status,notes:item.notes};
}

async function readServerNotebook(db: NonNullable<typeof authClient>, userId: string): Promise<CloudNotebook> {
  const rows=await db.from('items').select('id,title,expires_at,timezone,amount_minor,currency,category,provider,reference_number,renewal_cycle,cycle_months,anchor_day,reminder_offsets,status,source,notes,updated_at').eq('user_id',userId).order('expires_at').limit(1000);
  if(rows.error) throw rows.error;
  if(rows.data.length===1000) throw new Error('Notebook exceeds the current client paging limit. Export your data from the server.');
  const history=await db.from('item_events').select('item_id,type,occurred_at,previous_date,next_date').eq('user_id',userId).order('occurred_at',{ascending:false}).limit(5000);
  if(history.error) throw history.error;
  const events=z.array(EventSchema).parse(history.data);
  const profile=await db.from('profiles').select(profileProjection).eq('id',userId).single();
  if(profile.error) throw profile.error;
  const parsedProfile = ProfileSchema.parse(profile.data);
  const parsedRows = z.array(RowSchema).parse(rows.data);
  const items = parsedRows.map(row => ItemSchema.parse({
    id: row.id, title: row.title, expiresAt: row.expires_at, timezone: row.timezone,
    amountMinor: row.amount_minor, currency: row.currency, category: row.category, provider: row.provider,
    referenceNumber: row.reference_number, renewalCycle: row.renewal_cycle, cycleMonths: row.cycle_months,
    anchorDay: row.anchor_day, reminderOffsets: row.reminder_offsets, status: row.status, source: row.source, notes: row.notes,
    history: events.filter(event => event.item_id === row.id).reverse().map(event => ({
      type: event.type, occurredAt: event.occurred_at, previousDate: event.previous_date, nextDate: event.next_date,
    })),
  }));
  const itemMetadata = Object.fromEntries(parsedRows.map(row => [row.id, metadata(row.updated_at)]));
  const profileVersion = await profileMetadata(parsedProfile);
  const current=await db.auth.getUser();
  if(current.error||current.data.user?.id!==userId) throw new Error('Your account changed while loading. Open the notebook again.');
  const notebook = {userId,timezone:parsedProfile.timezone,items,itemMetadata,profileMetadata:profileVersion,source:'server' as const,stale:false};
  // Cache persistence must never turn a confirmed online read into a false
  // offline state. The server result remains authoritative for this session.
  try { await writeCloudCache({ accountId:userId, savedAt:new Date().toISOString(), timezone:notebook.timezone, items:notebook.items, itemMetadata:notebook.itemMetadata, profileMetadata:notebook.profileMetadata }); } catch { /* secure storage can be unavailable on a configured web/native runtime */ }
  return notebook;
}

/** Online-first: cached reads are explicitly marked stale and are never a write target. */
export async function readNotebook(options: { allowCache?: boolean } = {}): Promise<CloudNotebook> {
  const db=client();
  const identity=await db.auth.getUser();
  if(identity.error||!identity.data.user) throw new Error('Sign in before opening your cloud notebook.');
  const userId=identity.data.user.id;
  try { return await readServerNotebook(db, userId); }
  catch (error) {
    if (options.allowCache === false) throw error;
    const cached=await readCloudCache(userId);
    if (!cached) throw error;
    return { userId, timezone:cached.timezone, items:cached.items, itemMetadata:cached.itemMetadata, profileMetadata:cached.profileMetadata ?? metadata(cached.savedAt), source:'cache', stale:true };
  }
}

async function serverVersion(operation: SyncOperation): Promise<SyncMetadata | null> {
  const db=client();
  if (!operation.resourceId) return null;
  if (operation.kind === 'preferences.update') {
    const result = await db.from('profiles').select(profileProjection).eq('id', operation.resourceId).limit(1);
    if (result.error) throw result.error;
    return result.data[0] ? profileMetadata(ProfileSchema.parse(result.data[0])) : null;
  }
  const result=await db.from('items').select('updated_at').eq('id',operation.resourceId).limit(1);
  if(result.error) throw result.error;
  const row=result.data[0] as { updated_at?: unknown } | undefined;
  return typeof row?.updated_at === 'string' ? metadata(row.updated_at) : null;
}
async function assertVersion(operation: SyncOperation): Promise<void> {
  const actual=await serverVersion(operation);
  if (!sameSyncVersion(operation.expected, actual)) throw new SyncConflictError(operation, actual);
}

export async function writeCloudItem(item:Item,existing:boolean,operation:SyncOperation):Promise<MutationReceipt>{
  ItemSchema.parse(item);
  await assertVersion(operation);
  const db=client();
  const fields=itemFields(item);
  const expected=operation.expected;
  const query=existing
    ? db.from('items').update(fields).eq('id',item.id).eq('updated_at',expected?.updatedAt ?? '').select('id,updated_at')
    : db.from('items').insert({...fields,id:item.id,source:item.source}).select('id,updated_at');
  const result=await query;
  if(result.error) throw result.error;
  if(!result.data || result.data.length!==1) throw new SyncConflictError(operation,await serverVersion(operation));
  const row=result.data[0] as {updated_at:string};
  return {operationId:operation.operationId,metadata:metadata(row.updated_at)};
}

export async function cloudItemAction(id:string,action:'renew'|'close'|'delete'|'snooze',operation:SyncOperation):Promise<MutationReceipt>{
  await assertVersion(operation);
  const db=client();
  if(action==='delete') {
    const result=await db.from('items').delete().eq('id',id).eq('updated_at',operation.expected?.updatedAt ?? '').select('id');
    if(result.error) throw result.error;
    if(!result.data||result.data.length!==1) throw new SyncConflictError(operation,await serverVersion(operation));
  } else {
    const result=action==='snooze'?await db.rpc('snooze_item',{p_item_id:id,p_days:7}):await db.rpc('renew_item',{p_item_id:id,p_replacement_date:null,p_close:action==='close'});
    if(result.error) throw result.error;
  }
  return {operationId:operation.operationId,metadata:null};
}

export async function cloudPreferences(timezone:string,operation:SyncOperation):Promise<MutationReceipt>{
  await assertVersion(operation);
  const result=await client().rpc('update_reminder_preferences',{p_timezone:timezone,p_minute:540,p_quiet_start:1320,p_quiet_end:480,p_confirm_timezone:true});
  if(result.error) throw result.error;
  return {operationId:operation.operationId,metadata:null};
}
export async function deleteCloudAccount():Promise<void>{
  const result=await client().functions.invoke('account-delete',{body:{confirm:'DELETE_MY_ACCOUNT'}});if(result.error) throw result.error;
  z.object({deleted:z.literal(true)}).parse(result.data);
  await client().auth.signOut();
}
export async function extractCloudText(text:string):Promise<ExtractionCandidate>{
  const result=await client().functions.invoke('extraction',{body:{text}});if(result.error) throw result.error;
  const response=z.object({extraction:z.object({candidate:z.object({title:z.string(),expiresAt:z.string().nullable(),amountMinor:z.number().nullable(),currency:z.string().nullable(),dateOptions:z.array(z.string()),requiresConfirmation:z.literal(true)}).strict()})}).parse(result.data);
  const c=response.extraction.candidate;
  return ExtractionCandidateSchema.parse({title:c.title,expiresAt:c.dateOptions.length>1?null:c.expiresAt,amountMinor:c.amountMinor,currency:c.currency,ambiguousDate:c.dateOptions.length>1?{text:'Source date interpretations',options:c.dateOptions}:null,category:null,provider:null,referenceNumber:null,notes:null,requiresConfirmation:true});
}

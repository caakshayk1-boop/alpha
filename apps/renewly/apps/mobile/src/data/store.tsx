import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { calendarDate, createSyncOperation, ItemSchema, renewItem, SyncConflictError, UncertainWriteError, todayInZone, type Item, type SyncOperationKind } from '@renewly/domain';
import { defaults, validatePreferences, type Preferences } from './preferences';
import { clearCaptureDraftForAccount, setCaptureDraft } from './captureDraft';
import { readNotebook, writeCloudItem, cloudItemAction, cloudPreferences, type CloudNotebook } from '../adapters/notebook';
import { authClient } from '../adapters/auth';
import { clearCloudCache } from './cloudCache';
import { randomUUID } from 'expo-crypto';
import { candidateAdapter, CandidateWriteUncertainError } from '../adapters/candidates';
import { cloudStatusForRead } from './cloudStatus';

const STORAGE_KEY = '@renewly/local-demo/v1';
type State = { version: 1; mode: 'demo' | 'cloud'; cloudStatus: 'online' | 'stale'; onboarded: boolean; items: Item[]; preferences: Preferences };
function emptyState(): State { return { version: 1, mode: 'demo', cloudStatus: 'online', onboarded: false, items: [], preferences: defaults() }; }
function decode(raw: string): State {
  const data = JSON.parse(raw);
  if (data.version !== 1 || data.mode !== 'demo' || typeof data.onboarded !== 'boolean' || !Array.isArray(data.items)) throw new Error('This local notebook has an unsupported or invalid storage format. Reset the demo to begin again.');
  const items = data.items.map((item: unknown) => ItemSchema.parse(item));
  if (new Set(items.map((item: Item) => item.id)).size !== items.length) throw new Error('Duplicate renewal IDs in local storage.');
  return { version: 1, mode: 'demo', cloudStatus: 'online', onboarded: data.onboarded, items, preferences: validatePreferences(data.preferences) };
}
type Store = { state: State; cloudAccountId: string | null; ready: boolean; error: string | null; start: (preferences: Preferences, items: Item[]) => Promise<void>; save: (item: Item) => Promise<void>; confirmCandidate: (candidateId: string, accountId: string, item: Item) => Promise<string>; discardCandidate: (candidateId: string, accountId: string) => Promise<void>; remove: (id: string) => Promise<void>; renew: (id: string) => Promise<void>; snooze: (id: string) => Promise<void>; close: (id: string) => Promise<void>; setPreferences: (p: Preferences) => Promise<void>; reset: () => Promise<void>; openCloud: () => Promise<void>; refreshCloud: () => Promise<void>; leaveCloud: () => Promise<void> };
const Context = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(emptyState);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = useRef(state);
  const queue = useRef(Promise.resolve());
  const cloudUser = useRef<string | null>(null);
  const cloudMetadata = useRef<CloudNotebook['itemMetadata']>({});
  const cloudProfileMetadata = useRef<CloudNotebook['profileMetadata'] | null>(null);
  const cloudGeneration = useRef(0);
  const sessionAccount = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(raw => { if (raw) { const next = decode(raw); current.current = next; setState(next); } }).catch(e => setError(e instanceof Error ? e.message : 'Local storage could not be read.')).finally(() => setReady(true));
  }, []);
  async function leaveCloud() {
    const generation=++cloudGeneration.current;
    cloudUser.current = null;
    cloudMetadata.current = {};
    cloudProfileMetadata.current = null;
    // Clear cloud contents immediately without briefly redirecting an existing
    // notebook to onboarding while the separate local notebook is read.
    const safe={...emptyState(),onboarded:current.current.onboarded};current.current=safe;setState(safe);setCaptureDraft(null);
    const raw=await AsyncStorage.getItem(STORAGE_KEY);
    if(cloudGeneration.current!==generation) return;
    const local=raw?decode(raw):emptyState();current.current=local;setState(local);setCaptureDraft(null);
  }
  useEffect(() => {
    if(!authClient) return;
    const {data}=authClient.auth.onAuthStateChange((_event,session)=>{
      const account=session?.user.id ?? null;
      if(sessionAccount.current!==undefined && sessionAccount.current!==account) { ++cloudGeneration.current; setCaptureDraft(null); }
      sessionAccount.current=account;
      clearCaptureDraftForAccount(session?.user.id ?? null);
      if(cloudUser.current && session?.user.id!==cloudUser.current){
        const previous=cloudUser.current;
        cloudUser.current=null;cloudMetadata.current={};cloudProfileMetadata.current=null;void clearCloudCache(previous);
        const safe=emptyState();current.current=safe;setState(safe);setCaptureDraft(null);
      }
    });return ()=>data.subscription.unsubscribe();
  },[]);
  async function openCloud() {
    const generation=++cloudGeneration.current;
    const notebook=await readNotebook();
    if(cloudGeneration.current!==generation) throw new Error('Your notebook changed while loading. Open it again.');
    cloudUser.current=notebook.userId;cloudMetadata.current=notebook.itemMetadata;cloudProfileMetadata.current=notebook.profileMetadata;
    const next:State={version:1,mode:'cloud',cloudStatus:cloudStatusForRead(notebook.stale),onboarded:true,items:notebook.items,preferences:validatePreferences({...current.current.preferences,timezone:notebook.timezone})};
    current.current=next;setState(next);setCaptureDraft(null);
  }
  function applyNotebook(notebook: CloudNotebook) {
    cloudMetadata.current=notebook.itemMetadata;cloudProfileMetadata.current=notebook.profileMetadata;
    const cloudStatus = cloudStatusForRead(notebook.stale);
    const next={...current.current,items:notebook.items,cloudStatus};
    current.current=next;setState(next);
  }
  async function reconcile(user: string, generation: number): Promise<void> {
    try {
      const notebook=await readNotebook({allowCache:false});
      if(cloudUser.current!==user||notebook.userId!==user||cloudGeneration.current!==generation) throw new Error('Your account changed.');
      applyNotebook(notebook);
    } catch { if(cloudUser.current===user && current.current.mode==='cloud' && cloudGeneration.current===generation) { current.current={...current.current,cloudStatus:'stale'};setState(current.current); } }
  }
  function isTransportFailure(error: unknown): boolean {
    if (error instanceof TypeError) return true;
    const message=error instanceof Error?error.message.toLowerCase():'';
    return /network|fetch|timeout|aborted|readback|connection/.test(message);
  }
  function remote(kind: SyncOperationKind, resourceId: string | null, expected: ReturnType<typeof createSyncOperation>['expected'], operation: (op: ReturnType<typeof createSyncOperation>)=>Promise<unknown>): Promise<void>;
  function remote<T>(kind: SyncOperationKind, resourceId: string | null, expected: ReturnType<typeof createSyncOperation>['expected'], operation: (op: ReturnType<typeof createSyncOperation>)=>Promise<T>, expectedAccount: string): Promise<T>;
  function remote<T>(kind: SyncOperationKind, resourceId: string | null, expected: ReturnType<typeof createSyncOperation>['expected'], operation: (op: ReturnType<typeof createSyncOperation>)=>Promise<T>, expectedAccount?: string): Promise<T | void> {
    const generation=cloudGeneration.current;
    const queued=queue.current.catch(() => undefined).then(async () => {
      if(cloudGeneration.current!==generation) throw new Error('Your notebook changed. Review the change again.');
      const user=cloudUser.current;if(!user||current.current.mode!=='cloud'||(expectedAccount && user!==expectedAccount)) throw new Error('Reopen your cloud notebook before writing.');
      if(current.current.cloudStatus!=='online') throw new Error('Cloud notebook is unavailable. Refresh it before making a cloud change.');
      const session=await authClient?.auth.getSession();if(session?.data.session?.user.id!==user) throw new Error('Your account changed. Reopen the notebook.');
      if(cloudGeneration.current!==generation) throw new Error('Your notebook changed. Review the change again.');
      const op=createSyncOperation({operationId:randomUUID(),accountId:user,kind,resourceId,expected,createdAt:new Date().toISOString()});
      try {
        const result=await operation(op);
        if(cloudUser.current!==user||current.current.mode!=='cloud'||cloudGeneration.current!==generation) throw new Error('Your account changed.');
        const notebook=await readNotebook({allowCache:false});
        if(cloudUser.current!==user||notebook.userId!==user||cloudGeneration.current!==generation) throw new Error('Your account changed.');
        applyNotebook(notebook);
        return expectedAccount ? result : undefined;
      } catch (error) {
        if(error instanceof SyncConflictError) { await reconcile(user,generation); throw error; }
        if(error instanceof CandidateWriteUncertainError) { await reconcile(user,generation); throw error; }
        if(!isTransportFailure(error)) throw error;
        await reconcile(user,generation);
        throw new UncertainWriteError(op);
      }
    });
    queue.current=queued.then(() => undefined, () => undefined);
    return queued;
  }
  function commit(update: (state: State) => State, allowRecovery = false): Promise<void> {
    const operation = queue.current.catch(() => undefined).then(async () => {
      if (!ready) throw new Error('Please wait for local storage to load.');
      if (error && !allowRecovery) throw new Error(error);
      const next = decode(JSON.stringify(update(current.current)));
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      current.current = next; setState(next); if (allowRecovery) setError(null);
    });
    queue.current = operation;
    return operation;
  }
  const event = (id: string, type: string) => commit(s => ({ ...s, items: s.items.map(item => item.id === id ? ItemSchema.parse({ ...item, ...(type === 'closed' ? { status: item.expiresAt ? 'dismissed' : 'incomplete' } : {}), history: [...item.history, { type, occurredAt: new Date().toISOString() }] }) : item) }));
  const value: Store = { state, cloudAccountId: state.mode==='cloud'?cloudUser.current:null, ready, error,
    start: (preferences, items) => commit(() => ({ version: 1, mode: 'demo', cloudStatus:'online', onboarded: true, items, preferences: validatePreferences(preferences) })),
    save: item => current.current.mode==='cloud' ? remote(current.current.items.some(i=>i.id===item.id)?'item.update':'item.create',item.id,current.current.items.some(i=>i.id===item.id)?cloudMetadata.current[item.id]??null:null,op=>writeCloudItem(item,current.current.items.some(i=>i.id===item.id),op)) : commit(s => {
      const existing = s.items.find(i => i.id === item.id);
      if(!existing && item.status!=='dismissed' && s.items.filter(i=>i.status==='active'||i.status==='incomplete').length>=10) throw new Error('Free notebooks track 10 active items. Close or remove an item first. Plus purchases are not available in this preview.');
      const saved = ItemSchema.parse({ ...item, history: [...(existing?.history ?? []), { type: existing ? 'edited' : 'created', occurredAt: new Date().toISOString(), ...(existing && existing.expiresAt !== item.expiresAt ? { previousDate: existing.expiresAt, nextDate: item.expiresAt } : {}) }] });
      return { ...s, items: existing ? s.items.map(i => i.id === saved.id ? saved : i) : [...s.items, saved] };
    }),
    confirmCandidate: async (candidateId, accountId, item) => {
      const receipt=await remote('item.create',item.id,null,()=>candidateAdapter.confirm(accountId,candidateId,item),accountId);
      return receipt.itemId;
    },
    discardCandidate: async (candidateId, accountId) => { await remote('item.delete',candidateId,null,()=>candidateAdapter.discard(accountId,candidateId),accountId); },
    remove: id => current.current.mode==='cloud' ? remote('item.delete',id,cloudMetadata.current[id]??null,op=>cloudItemAction(id,'delete',op)) : commit(s => ({ ...s, items: s.items.filter(i => i.id !== id) })),
    renew: id => current.current.mode==='cloud' ? remote('item.renew',id,cloudMetadata.current[id]??null,op=>cloudItemAction(id,'renew',op)) : commit(s => ({ ...s, items: s.items.map(item => item.id === id ? renewItem(item, todayInZone(item.timezone, new Date().toISOString()), new Date().toISOString()) : item) })),
    snooze: id => {
       if(current.current.mode==='cloud') return remote('item.snooze',id,cloudMetadata.current[id]??null,op=>cloudItemAction(id,'snooze',op));
      const item = current.current.items.find(i => i.id === id);
      if (!item) return Promise.reject(new Error('Renewal not found.'));
      const until = calendarDate(todayInZone(item.timezone, new Date().toISOString())).add({ days: 7 }).toString();
      return event(id, `snoozed until ${until} · local record only`);
    }, close: id => current.current.mode==='cloud' ? remote('item.close',id,cloudMetadata.current[id]??null,op=>cloudItemAction(id,'close',op)) : event(id, 'closed'),
    setPreferences: async preferences => {
      if(current.current.mode==='cloud') {const validated=validatePreferences(preferences);await remote('preferences.update',cloudUser.current,cloudProfileMetadata.current,op=>cloudPreferences(validated.timezone,op));const next={...current.current,preferences:validated};current.current=next;setState(next);}
      else await commit(s => ({ ...s, preferences: validatePreferences(preferences) }));
    },
    reset: async () => { if(current.current.mode==='cloud') throw new Error('Switch to local demo before resetting demo data.');await commit(() => emptyState(), true); setCaptureDraft(null); },
    openCloud,refreshCloud:openCloud,leaveCloud,
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStore(): Store { const value = useContext(Context); if (!value) throw new Error('StoreProvider missing'); return value; }

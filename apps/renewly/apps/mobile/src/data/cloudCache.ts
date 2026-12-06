import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import { ItemSchema, SyncMetadataSchema, cloudCacheKey, type Item, type SyncMetadata } from '@renewly/domain';

const CacheSchema = z.object({
  version: z.literal(1),
  accountId: z.string().uuid(),
  savedAt: z.string(),
  timezone: z.string(),
  items: z.array(ItemSchema),
  itemMetadata: z.record(z.string(), SyncMetadataSchema),
  profileMetadata: SyncMetadataSchema.nullable(),
}).strict();

export type CloudCache = {
  accountId: string;
  savedAt: string;
  timezone: string;
  items: Item[];
  itemMetadata: Record<string, SyncMetadata>;
  profileMetadata: SyncMetadata | null;
};

const webStorage = {
  getItem: (key: string) => typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(key),
  setItem: (key: string, value: string) => {
    if (typeof sessionStorage === 'undefined') throw new Error('Cloud cache storage is unavailable.');
    sessionStorage.setItem(key, value);
  },
  removeItem: (key: string) => { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key); },
};

async function getItem(key: string): Promise<string | null> {
  return Platform.OS === 'web' ? webStorage.getItem(key) : SecureStore.getItemAsync(key);
}
async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') webStorage.setItem(key, value);
  else await SecureStore.setItemAsync(key, value);
}
async function removeItem(key: string): Promise<void> {
  if (Platform.OS === 'web') webStorage.removeItem(key);
  else await SecureStore.deleteItemAsync(key);
}

export async function readCloudCache(accountId: string): Promise<CloudCache | null> {
  const key = cloudCacheKey(accountId);
  const raw = await getItem(key);
  if (!raw) return null;
  try {
    const cache = CacheSchema.parse(JSON.parse(raw));
    return cache.accountId === accountId ? cache : null;
  } catch {
    await removeItem(key);
    return null;
  }
}

export async function writeCloudCache(cache: CloudCache): Promise<void> {
  const value = CacheSchema.parse({ version: 1, ...cache });
  await setItem(cloudCacheKey(cache.accountId), JSON.stringify(value));
}

export async function clearCloudCache(accountId: string): Promise<void> {
  await removeItem(cloudCacheKey(accountId));
}

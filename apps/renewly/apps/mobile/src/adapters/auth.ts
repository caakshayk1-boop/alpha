import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Linking from 'expo-linking';
import { createClient } from '@supabase/supabase-js';

// Native secrets remain in OS-protected storage. Web uses tab-scoped browser storage,
// which is script-accessible and is not equivalent to native secure storage.
const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};
const webStorage = {
  getItem: (key: string) => typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(key),
  setItem: (key: string, value: string) => { if (typeof sessionStorage === 'undefined') throw new Error('Tab storage is unavailable.'); sessionStorage.setItem(key, value); },
  removeItem: (key: string) => { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key); },
};
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
function configuredClient() {
  if (!url || !key) return null;
  try {
    return createClient(url, key, { auth: { storage: Platform.OS === 'web' ? webStorage : secureStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' } });
  } catch {
    // A malformed public configuration must not prevent the local notebook from opening.
    return null;
  }
}
export const authClient = configuredClient();
export async function sendMagicLink(email: string) {
  if (!authClient) throw new Error('Supabase authentication is unconfigured.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error('Enter a valid email address.');
  const { error } = await authClient.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: Linking.createURL('/auth'), shouldCreateUser: true } });
  if (error) throw error;
}
export async function consumeAuthLink(link: string) {
  if (!authClient) return;
  if(link.length>8192) throw new Error('Authentication link is too long.');
  const parsed = new URL(link);
  // Accept only the app callback. Other links must not trigger an auth exchange.
  const nativeCallback=parsed.protocol==='renewly:' && (parsed.hostname==='auth'||parsed.pathname==='/auth');
  const devCallback=['exp:','exps:'].includes(parsed.protocol)&&parsed.pathname==='/--/auth';
  const webCallback=Platform.OS==='web'&&typeof location!=='undefined'&&parsed.origin===location.origin&&parsed.pathname==='/auth';
  if(!nativeCallback&&!devCallback&&!webCallback) return;
  const code = parsed.searchParams.get('code');
  if (typeof code !== 'string') return;
  const { error } = await authClient.auth.exchangeCodeForSession(code);
  if (error) throw error;
}
export function startAuthRefresh(): () => void {
  if (!authClient || Platform.OS === 'web') return () => undefined;
  authClient.auth.startAutoRefresh();
  const subscription = AppState.addEventListener('change', status => { if (status === 'active') authClient?.auth.startAutoRefresh(); else authClient?.auth.stopAutoRefresh(); });
  return () => { subscription.remove(); authClient?.auth.stopAutoRefresh(); };
}

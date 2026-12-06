import React, { useEffect, useState } from 'react';
import { Stack, Redirect, usePathname } from 'expo-router';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider, useStore } from '../src/data/store';
import { ThemeProvider, useTheme } from '../src/ui/theme';
import { Button, Loading, Notice, Screen } from '../src/ui/components';
import { t } from '../src/i18n/en';
import { consumeAuthLink, startAuthRefresh } from '../src/adapters/auth';
import { ConfirmAction } from '../src/ui/ConfirmAction';

function Routes() {
  const { ready, state, error, reset } = useStore();
  const { dark, reduceMotion } = useTheme();
  const path = usePathname();
  const [authError, setAuthError] = useState('');
  const [resetting, setResetting] = useState(false);
  useEffect(() => {
    const dispose = startAuthRefresh();
    const received = new Set<string>();
    const handle = (url: string) => {
      if (received.has(url)) return;
      received.add(url);
      consumeAuthLink(url).catch(e => setAuthError(e instanceof Error ? e.message : 'Authentication failed.'));
    };
    Linking.getInitialURL().then(url => { if (url) handle(url); }).catch(() => setAuthError('The initial account link could not be opened.'));
    const listener = Linking.addEventListener('url', ({ url }) => handle(url));
    return () => { dispose(); listener.remove(); };
  }, []);
  if (!ready) return <Loading />;
  if (error) return <Screen title={t('error')} back={false}>
    <Notice error>{error}</Notice>
    <Button title={t('reset')} onPress={() => setResetting(true)} />
    {authError && <Notice error>{authError}</Notice>}
    <ConfirmAction visible={resetting} title={t('resetTitle')} body={t('resetBody')} action={t('resetAction')} onCancel={() => setResetting(false)} onConfirm={() => reset().then(() => setResetting(false)).catch(e => setAuthError(String(e)))} />
  </Screen>;
  if (!state.onboarded && path !== '/onboarding' && path !== '/auth') return <Redirect href="/onboarding" />;
  return <><StatusBar style={dark ? 'light' : 'dark'} />{authError ? <Notice error>{authError}</Notice> : null}<Stack screenOptions={{ headerShown: false, animation: reduceMotion ? 'none' : 'fade', animationDuration: 160, contentStyle: { backgroundColor: 'transparent' } }} /></>;
}
function Themed() { const { state } = useStore(); return <ThemeProvider choice={state.preferences.theme}><Routes /></ThemeProvider>; }
export default function Layout() { return <StoreProvider><Themed /></StoreProvider>; }

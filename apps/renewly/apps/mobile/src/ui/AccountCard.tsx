import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { authClient, sendMagicLink } from '../adapters/auth';
import { errorMessage } from '../data/items';
import { Button, Card, Field, Label, Notice } from './components';
import { t } from '../i18n/en';
import { useStore } from '../data/store';
import { deleteCloudAccount } from '../adapters/notebook';
import { ConfirmAction } from './ConfirmAction';

export function AccountCard() {
  const {state,openCloud,leaveCloud}=useStore();
  const [deleting,setDeleting]=useState(false);
  const [email, setEmail] = useState(''); const [signedIn, setSignedIn] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!authClient) return;
    authClient.auth.getSession().then(({ data, error }) => { if (error) setError(error.message); else setSignedIn(!!data.session); });
    const { data } = authClient.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);
  async function act() {
    setBusy(true); setError(''); setMessage('');
    try {
      if (signedIn) { const result = await authClient!.auth.signOut(); if (result.error) throw result.error; setMessage('Signed out. Your local demo remains on this device.'); }
      else { await sendMagicLink(email); setMessage(t('authSent')); }
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
   async function cloud(operation:()=>Promise<void>){setBusy(true);setError('');try{await operation();setMessage('Notebook opened. Demo items are never uploaded automatically.');}catch(e){setError(errorMessage(e));}finally{setBusy(false);}}
   return <Card><Label large>{t('account')}</Label><Notice>{t('plusUnavailable')}</Notice>
    <Label subdued>{authClient ? 'Sign in, then explicitly open your separate cloud notebook. Cloud mode is online-only; demo data stays local.' : t('authUnavailable')}</Label>
    {authClient && <>{Platform.OS === 'web' && <Notice>Web preview uses tab-scoped browser session storage, not native secure storage. It is accessible to page scripts. Open the magic link in this same tab; closing the tab clears the session.</Notice>}{!signedIn && <Field label={t('email')} value={email} onChangeText={setEmail} keyboardType="email-address" />}<Button title={signedIn ? t('signOut') : t('signIn')} onPress={act} disabled={busy} variant="secondary" /></>}
    {signedIn && <><Button title={state.mode==='cloud'?'Refresh cloud notebook':'Open cloud notebook'} onPress={()=>cloud(openCloud)} disabled={busy} variant="secondary" /><Button title="Delete cloud account" onPress={()=>setDeleting(true)} disabled={busy} variant="danger" /></>}
    {state.mode==='cloud' && <Button title="Return to local notebook" onPress={()=>cloud(leaveCloud)} disabled={busy} variant="secondary" />}
    {message ? <Notice>{message}</Notice> : null}{error ? <Notice error>{error}</Notice> : null}
    <ConfirmAction visible={deleting} title="Permanently delete cloud account?" body="This deletes server items and documents, then your account. Local demo records are separate and remain on this device. This cannot be undone." action="Delete cloud account" busy={busy} onCancel={()=>setDeleting(false)} onConfirm={()=>cloud(async()=>{await deleteCloudAccount();await leaveCloud();setDeleting(false);})} />
   </Card>;
}

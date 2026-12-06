import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '../src/data/store';
import { errorMessage } from '../src/data/items';
import { validatePreferences } from '../src/data/preferences';
import { requestNotificationPermission } from '../src/adapters/notifications';
import { shareExport, type ExportKind } from '../src/adapters/export';
import { Button, Card, Chip, Field, Label, Notice, Screen, styles } from '../src/ui/components';
import { ConfirmAction } from '../src/ui/ConfirmAction';
import { AccountCard } from '../src/ui/AccountCard';
import { t } from '../src/i18n/en';
import type { ThemeChoice } from '../src/ui/theme';
import {ModeNotice} from '../src/ui/ModeNotice';

export default function Settings() {
  const { state, setPreferences, reset } = useStore(); const p = state.preferences;
  const [timezone, setTimezone] = useState(p.timezone); const [currency, setCurrency] = useState(p.currency);
  const [confirmTimezone, setConfirmTimezone] = useState(false); const [resetting, setResetting] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function act(operation: () => Promise<void>) { setError(''); setMessage(''); setBusy(true); try { await operation(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } }
  async function apply() { await setPreferences(validatePreferences({ ...p, timezone: timezone.trim(), currency: currency.trim().toUpperCase() })); setMessage(state.mode==='demo'?'Preferences saved locally. Existing item dates, currencies, and time zones are unchanged.':'Server preferences confirmed. Item timezones and reminders were rescheduled; expiry calendar dates are unchanged.'); setConfirmTimezone(false); }
  function submit() { try { validatePreferences({ ...p, timezone: timezone.trim(), currency: currency.trim().toUpperCase() }); if (timezone.trim() !== p.timezone) setConfirmTimezone(true); else act(apply); } catch (e) { setError(errorMessage(e)); } }
  return <Screen title={t('settings')} subtitle={t('tagline')}>
    <ModeNotice />
    <Card><Label large>{t('preferences')}</Label><Label subdued>{t('locale')}</Label>
      <Field label={t('timezone')} value={timezone} onChangeText={setTimezone} /><Field label={t('currency')} value={currency} onChangeText={setCurrency} />
      <Button title="Save preferences" variant="secondary" disabled={busy} onPress={submit} />
      <Label>{t('theme')}</Label><View style={styles.row}>{(['system', 'light', 'dark'] as ThemeChoice[]).map(theme => <Chip key={theme} title={t(theme)} selected={p.theme === theme} onPress={() => act(() => setPreferences({ ...p, theme }))} />)}</View>
    </Card>
    <Card><Label large>{t('permission')}</Label><Label subdued>{t('permissionSub')}</Label><Button title={t('permission')} variant="secondary" disabled={busy} onPress={() => act(async () => { const allowed = await requestNotificationPermission(); setMessage(t(allowed ? 'notificationAllowed' : 'notificationDenied')); })} /><Notice>{t('backend')}</Notice></Card>
    <AccountCard />
    <Card><Label large>{t('export')}</Label><Label subdued>{t('exportSub')}</Label><View style={styles.row}>{(['JSON', 'CSV', 'ICS'] as ExportKind[]).map(kind => <Button key={kind} title={kind} disabled={busy} variant="secondary" onPress={() => act(async () => { await shareExport(state.items, p, kind); setMessage('Export prepared. Native sharing does not confirm that a recipient saved the file.'); })} />)}</View><Label subdued>ICS includes dated open items as all-day events. JSON includes history; CSV is a flat summary.</Label></Card>
    {message ? <Notice>{message}</Notice> : null}{error ? <Notice error>{error}</Notice> : null}
    {state.mode==='demo' && <Button title={t('reset')} variant="danger" disabled={busy} onPress={() => setResetting(true)} />}
    <ConfirmAction visible={resetting} title={t('resetTitle')} body={t('resetBody')} action={t('resetAction')} busy={busy} onCancel={() => setResetting(false)} onConfirm={() => act(async () => { await reset(); setResetting(false); router.replace('/onboarding'); })} />
    <ConfirmAction visible={confirmTimezone} title="Change your profile time zone?" body={state.mode==='demo'?'This changes the local grouping date and defaults. Existing item timezones and expiry dates remain unchanged. No notifications are scheduled.':'This reschedules all cloud items to this timezone, without changing calendar expiry dates. Confirm only if this is your preferred reminder timezone.'} action="Change time zone" busy={busy} onCancel={() => setConfirmTimezone(false)} onConfirm={() => act(apply)} />
  </Screen>;
}

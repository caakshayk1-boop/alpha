import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { formatDate, formatMoney, daysBetween, todayInZone } from '@renewly/domain';
import * as Clipboard from 'expo-clipboard';
import { useStore } from '../../src/data/store';
import { errorMessage } from '../../src/data/items';
import { Button, Card, Label, Notice, Screen, styles } from '../../src/ui/components';
import { ConfirmAction } from '../../src/ui/ConfirmAction';
import { t } from '../../src/i18n/en';
import {ModeNotice} from '../../src/ui/ModeNotice';

export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { state, renew, snooze, remove, close } = useStore();
  const item = state.items.find(i => i.id === id); const { locale } = state.preferences;
  const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [deleting, setDeleting] = useState(false); const [closing, setClosing] = useState(false);
  async function act(operation: () => Promise<void>, success: string) { setBusy(true); setError(''); setMessage(''); try { await operation(); setMessage(success); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } }
  if (!item) return <Screen title={t('notFound')}><Notice>{t('notFound')}</Notice></Screen>;
  const days=item.expiresAt?daysBetween(todayInZone(item.timezone,new Date().toISOString()),item.expiresAt):null;
  return <Screen title={item.title} subtitle={item.provider ?? undefined}>
    <ModeNotice />
    {days!==null && <Label large>{days<0?`Expired ${Math.abs(days)} days ago`:days===0?'Expires today':`Expires in ${days} days`}</Label>}
    <Card><Label large>{item.expiresAt ? formatDate(item.expiresAt, locale) : t('incomplete')}</Label><Label>{item.amountMinor !== null && item.currency ? formatMoney(item.amountMinor, item.currency, locale) : 'Amount not recorded'}</Label><Label subdued>{item.renewalCycle} · {item.timezone}</Label>{item.referenceNumber && <Label>{t('reference')}: {item.referenceNumber}</Label>}{item.category && <Label>{item.category}</Label>}{item.notes && <Label>{item.notes}</Label>}<Label subdued>{item.status} · {item.source}</Label></Card>
    <View style={styles.stack}><Button title={t('edit')} onPress={() => router.push({ pathname: '/edit', params: { id } })} />
    {item.referenceNumber && <Button title="Copy reference number" variant="secondary" onPress={()=>act(async()=>{await Clipboard.setStringAsync(item.referenceNumber!);},'Reference copied.')} />}
    {item.status !== 'dismissed' && <><Button title={t('renewed')} variant="secondary" disabled={busy || !item.expiresAt} onPress={() => item.renewalCycle === 'none' ? setMessage(t('replacement')) : act(() => renew(id), t('renewedTitle'))} />
    <Button title={t('snooze')} variant="secondary" disabled={busy} onPress={() => act(() => snooze(id), state.mode==='demo'?t('snoozeNote'):'Server reminders moved forward. Real delivery still requires configured push.')} />
    {item.renewalCycle === 'none' && item.expiresAt && <Button title={t('close')} variant="secondary" disabled={busy} onPress={() => setClosing(true)} />}</>}
    <Button title={t('remove')} variant="danger" disabled={busy} onPress={() => setDeleting(true)} /></View>
    {message ? <Notice>{message}</Notice> : null}{error ? <Notice error>{error}</Notice> : null}
    <Label large>{t('history')}</Label>{item.history.length ? [...item.history].reverse().map((event, index) => <Card key={`${event.occurredAt}-${index}`}><Label>{event.type}</Label><Label subdued>{new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: item.timezone }).format(new Date(event.occurredAt))}</Label>{'nextDate' in event && <Label subdued>{event.previousDate ?? 'Unknown'} → {event.nextDate ?? 'Unknown'}</Label>}</Card>) : <Label subdued>{t('noHistory')}</Label>}
    <Label subdued>{state.mode==='demo'?t('backend'):'Cloud writes are server-confirmed; scheduled delivery is not yet verified.'}</Label>
    <ConfirmAction visible={deleting} title={t('deleteTitle')} body={t('deleteBody')} action={t('deleted')} busy={busy} onCancel={() => setDeleting(false)} onConfirm={() => act(async () => { await remove(id); setDeleting(false); router.replace('/'); }, '')} />
    <ConfirmAction visible={closing} title={t('close')} body="Close this one-off renewal without inventing a new date?" action={t('close')} busy={busy} onCancel={() => setClosing(false)} onConfirm={() => act(async () => { await close(id); setClosing(false); }, 'One-off renewal closed.')} />
  </Screen>;
}

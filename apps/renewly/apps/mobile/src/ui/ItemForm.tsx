import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatMoney, type Item } from '@renewly/domain';
import { t } from '../i18n/en';
import { useStore } from '../data/store';
import { errorMessage, itemFromForm, type FormValues } from '../data/items';
import { Button, Chip, Field, Label, Notice, styles } from './components';
import { useTheme } from './theme';

export const cycles: Item['renewalCycle'][] = ['none', 'monthly', 'quarterly', 'annual', 'biennial', 'custom'];
export function Check({ label, checked, onPress, testID }: { label: string; checked: boolean; onPress: () => void; testID?: string }) {
  const { colors } = useTheme();
  return <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={onPress} style={[styles.row, { minHeight: 48, paddingVertical: 8 }]}><Text style={{ color: colors.accent, fontSize: 24 }}>{checked ? '☑' : '☐'}</Text><View style={{ flex: 1 }}><Label>{label}</Label></View></Pressable>;
}
export function ItemForm({ base, onSave, dateOptions = null, confirmation = false }: { base: Item; onSave: (item: Item) => Promise<void>; dateOptions?: { text: string; options: string[] } | null; confirmation?: boolean }) {
  const { state } = useStore();
  const [values, setValues] = useState<FormValues>(() => ({ title: base.title, date: base.expiresAt ?? '', unknown: !base.expiresAt, amount: base.amountMinor !== null && base.currency ? formatMoney(base.amountMinor, base.currency, state.preferences.locale) : '', currency: base.currency ?? '', timezone: base.timezone, category: base.category ?? '', provider: base.provider ?? '', referenceNumber: base.referenceNumber ?? '', notes: base.notes ?? '', cycle: base.renewalCycle, cycleMonths: base.cycleMonths?.toString() ?? '', offsets: base.reminderOffsets.join(', ') }));
  const [chosen, setChosen] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [more,setMore]=useState(confirmation||!!base.expiresAt);
  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) { setValues(v => ({ ...v, [key]: value })); setVerified(false); }
  async function save() {
    setError(''); setBusy(true);
    try {
      if (confirmation && !verified) throw new Error('Confirm that you checked every detail.');
      if (dateOptions && !chosen) throw new Error('Choose one of the ambiguous date interpretations explicitly.');
      await onSave(itemFromForm(values, base, state.preferences.locale));
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  return <View style={styles.stack}>
    <Field label={t('title')} testID="item-title" value={values.title} onChangeText={v => update('title', v)} placeholder="e.g. Home insurance" />
    {dateOptions && <Notice><View style={styles.stack}><Label>{t('ambiguous')} {dateOptions.text}</Label>{dateOptions.options.map(option => <Chip key={option} title={option} selected={chosen === option} onPress={() => { setChosen(option); setValues(v => ({ ...v, date: option, unknown: false })); setVerified(false); }} />)}</View></Notice>}
    <Field label={t('date')} testID="item-date" value={values.date} onChangeText={v => { update('date', v); setValues(old => ({ ...old, unknown: !v.trim() })); }} placeholder="2027-01-31" />
    <Check label={t('unknown')} checked={values.unknown} onPress={() => update('unknown', !values.unknown)} />
    <Button title={more?'Fewer details':'More details'} variant="secondary" onPress={()=>setMore(!more)} />
    {more && <>
    <Field label={t('amount')} value={values.amount} onChangeText={v => update('amount', v)} keyboardType="decimal-pad" placeholder="Optional" />
    <Field label={t('currency')} value={values.currency} onChangeText={v => update('currency', v)} placeholder="USD" />
    <Label subdued>{t('cycle')}</Label><View style={styles.row}>{cycles.map(cycle => <Chip key={cycle} title={cycle === 'none' ? 'One-off' : cycle.charAt(0).toUpperCase() + cycle.slice(1)} selected={values.cycle === cycle} onPress={() => update('cycle', cycle)} />)}</View>
    {values.cycle === 'custom' && <Field label={t('cycleMonths')} value={values.cycleMonths} onChangeText={v => update('cycleMonths', v)} keyboardType="number-pad" />}
    <Field label={t('timezone')} value={values.timezone} onChangeText={v => update('timezone', v)} />
    <Field label={t('reminders')} value={values.offsets} onChangeText={v => update('offsets', v)} />
    <Notice>{state.mode==='demo'?t('backend'):'Cloud item writes are confirmed by the server. Push delivery is not yet configured.'}</Notice>
    <Field label={t('category')} value={values.category} onChangeText={v => update('category', v)} />
    <Field label={t('provider')} value={values.provider} onChangeText={v => update('provider', v)} />
    <Field label={t('reference')} value={values.referenceNumber} onChangeText={v => update('referenceNumber', v)} />
    <Field label={t('notes')} multiline value={values.notes} onChangeText={v => update('notes', v)} />
    </>}
    {confirmation && <Check label={t('verified')} testID="confirm-source" checked={verified} onPress={() => setVerified(!verified)} />}
    {error ? <Notice error>{error}</Notice> : null}
    <Button testID="save-renewal" title={busy ? t('saving') : t('save')} onPress={save} disabled={busy || (confirmation && !verified) || (!!dateOptions && !chosen)} />
  </View>;
}

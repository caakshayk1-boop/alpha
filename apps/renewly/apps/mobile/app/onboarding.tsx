import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { t } from '../src/i18n/en';
import { useStore } from '../src/data/store';
import { regions, type RegionCode } from '../src/data/preferences';
import { errorMessage, starterItem, starterChoices, syntheticItems } from '../src/data/items';
import { Button, Card, Chip, Field, Label, Notice, Screen, styles } from '../src/ui/components';

export default function Onboarding() {
  const { state, start } = useStore();
  const [region, setRegion] = useState<RegionCode>(state.preferences.region);
  const [examples, setExamples] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [dates, setDates] = useState<Record<string, string>>({});
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const choices = starterChoices({ ...state.preferences, region });
  async function begin() {
    setBusy(true); setError('');
    try {
      const pack = regions.find(r => r.code === region)!;
      const preferences = { region, currency: pack.currency, locale: pack.locale, timezone: pack.timezone, theme: state.preferences.theme };
      const starters = selected.map(title => starterItem(title, dates[title]?.trim() || null, preferences));
      await start(preferences, [...(examples ? syntheticItems(preferences) : []), ...starters]); router.replace('/');
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  return <Screen title={t('onboardingTitle')} subtitle={t('onboardingSub')} back={false}>
    <Notice>{t('demoExplanation')}</Notice>
    <Card><Label large>Make it yours</Label><Label subdued>Start with a clean notebook, or explore with labelled fictional examples.</Label><View style={styles.row}><Chip title="Include examples" selected={examples} onPress={() => setExamples(true)} /><Chip title="Start fresh" selected={!examples} onPress={() => setExamples(false)} /></View></Card>
    <Card><Label large>{t('region')}</Label><View style={styles.row}>{regions.map(r => <Chip key={r.code} title={r.label} selected={region === r.code} onPress={() => { setRegion(r.code); setSelected([]); setDates({}); }} />)}</View></Card>
    <Card><Label large>{t('starters')}</Label><View style={styles.row}>{choices.map(choice => <Chip key={choice.key} title={choice.label} selected={selected.includes(choice.label)} onPress={() => setSelected(old => old.includes(choice.label) ? old.filter(v => v !== choice.label) : [...old, choice.label])} />)}</View></Card>
    {selected.map(title => <Field key={title} label={`${title} · YYYY-MM-DD (optional)`} value={dates[title] ?? ''} onChangeText={value => setDates(old => ({ ...old, [title]: value }))} placeholder="Leave blank if unknown" />)}
    {error ? <Notice error>{error}</Notice> : null}
    <Button testID="start-demo" title={busy ? t('saving') : t('start')} disabled={busy} onPress={begin} />
  </Screen>;
}

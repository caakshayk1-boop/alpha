import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { daysBetween, formatDate, groupItems, todayInZone } from '@renewly/domain';
import { t } from '../src/i18n/en';
import { useStore } from '../src/data/store';
import { ItemRow } from '../src/ui/ItemRow';
import { Button, Chip, Field, Label, Screen, styles } from '../src/ui/components';
import { ModeNotice } from '../src/ui/ModeNotice';
import { HouseholdCard, HouseholdFilter, HouseholdReveal, HouseholdTitle, dashboardStyles, type HouseholdTone } from '../src/ui/HouseholdDashboard';
import { NextStep } from '../src/ui/NextStep';
import { useTheme } from '../src/ui/theme';
import { AutopilotPanel } from '../src/ui/AutopilotPanel';
import { HouseholdAccessPanel } from '../src/ui/HouseholdAccessPanel';

type Focus = 'all' | 'due' | 'missing' | 'upcoming';
const spaceTones: HouseholdTone[] = ['sky', 'mint', 'lilac', 'coral', 'cream'];

export default function Home() {
  const { state } = useStore();
  const { colors } = useTheme();
  const [now, setNow] = useState(() => new Date().toISOString());
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [focus, setFocus] = useState<Focus>('all');
  useEffect(() => { const timer = setInterval(() => setNow(new Date().toISOString()), 30000); return () => clearInterval(timer); }, []);
  const today = todayInZone(state.preferences.timezone, now);
  const active = state.items.filter(item => item.status !== 'dismissed');
  const missing = active.filter(item => !item.expiresAt || item.status === 'incomplete');
  const due = active.filter(item => item.status === 'active' && item.expiresAt && daysBetween(today, item.expiresAt) <= 0);
  const upcoming = active.filter(item => item.status === 'active' && item.expiresAt && daysBetween(today, item.expiresAt) > 0);
  const spaces = [...new Set(active.map(item => item.category?.trim() || 'Unsorted'))].sort((a, b) => a.localeCompare(b));
  const query = search.trim().toLocaleLowerCase();
  const filtered = active.filter(item => {
    if (category && (item.category?.trim() || 'Unsorted') !== category) return false;
    if (query && !`${item.title} ${item.provider ?? ''} ${item.referenceNumber ?? ''}`.toLocaleLowerCase().includes(query)) return false;
    if (focus === 'missing') return missing.some(candidate => candidate.id === item.id);
    if (focus === 'due') return due.some(candidate => candidate.id === item.id);
    if (focus === 'upcoming') return upcoming.some(candidate => candidate.id === item.id);
    return true;
  });
  const groups = groupItems(filtered, today);
  const todayItems = groups.find(group => group.key === 'next30')!.items.filter(item => item.expiresAt === today);
  const actionItems = [...groups.find(group => group.key === 'overdue')!.items, ...todayItems];
  const dateItems = groups.find(group => group.key === 'incomplete')!.items;
  const nextGroups = groups.filter(group => ['next30', 'next90', 'later'].includes(group.key)).map(group => ({ ...group, items: group.items.filter(item => item.expiresAt !== today) })).filter(group => group.items.length);
  // History uses real events in the last seven local calendar dates, including today.
  const weekEvents = state.items.flatMap(item => item.history).filter(event => {
    const age = daysBetween(todayInZone(state.preferences.timezone, event.occurredAt), today);
    return age >= 0 && age < 7 && event.occurredAt <= now;
  });
  const renewedCount = weekEvents.filter(event => event.type === 'renewed').length;
  const closedCount = weekEvents.filter(event => event.type === 'closed').length;
  const closed = state.items.filter(item => item.status === 'dismissed' && (!category || (item.category?.trim() || 'Unsorted') === category) && (!query || item.title.toLocaleLowerCase().includes(query)));
  const hasFilter = category !== null || focus !== 'all' || !!query;

  return <Screen title="Today" subtitle={`${formatDate(today, state.preferences.locale)} · A little ahead. A lot less to carry.`} back={false} eyebrow="RENEWLY / A LITTLE AHEAD">
    <NextStep today={today} />
    <ModeNotice />
    <View style={styles.stack}>
      <Label subdued>{active.length} active {active.length === 1 ? 'responsibility' : 'responsibilities'} · one clear next step at a time.</Label>
      <View style={styles.row}><Button title={t('add')} testID="add-renewal" onPress={() => router.push('/edit')} /><Button title={t('capture')} variant="secondary" onPress={() => router.push('/capture')} /><Button title={t('settings')} variant="secondary" onPress={() => router.push('/settings')} /></View>
    </View>

    <View style={dashboardStyles.section}><HouseholdTitle>Your notebook, at a glance</HouseholdTitle><Label subdued>A clear view of what matters next. Tap to focus.</Label>
      <View style={dashboardStyles.grid}>
        <HouseholdFilter title="Due & overdue" detail={`${due.length} to review`} tone="coral" selected={focus === 'due'} onPress={() => setFocus(focus === 'due' ? 'all' : 'due')} testID="focus-due" />
        <HouseholdFilter title="Dates to find" detail={`${missing.length} need a date`} tone="lilac" selected={focus === 'missing'} onPress={() => setFocus(focus === 'missing' ? 'all' : 'missing')} testID="focus-missing" />
        <HouseholdFilter title="Next up" detail={`${upcoming.length} upcoming`} tone="sky" selected={focus === 'upcoming'} onPress={() => setFocus(focus === 'upcoming' ? 'all' : 'upcoming')} testID="focus-upcoming" />
        <HouseholdFilter title="All active" detail={`${active.length} responsibilities`} tone="mint" selected={focus === 'all'} onPress={() => setFocus('all')} testID="focus-all" />
      </View>
    </View>

    <View style={dashboardStyles.section}><HouseholdTitle>The different parts of life</HouseholdTitle><Label subdued>Spaces follow the categories you save on your items.</Label>
      <View style={styles.row}><Chip title="All spaces" selected={category === null} onPress={() => setCategory(null)} /></View>
      {spaces.length ? <View style={dashboardStyles.grid}>{spaces.map((space, index) => <HouseholdFilter key={space} title={space} detail={`${active.filter(item => (item.category?.trim() || 'Unsorted') === space).length} active`} tone={spaceTones[index % spaceTones.length]} selected={category === space} onPress={() => setCategory(category === space ? null : space)} />)}</View> : <HouseholdCard tone="sky"><Label>Add a category like Home, Travel, or Subscriptions when you save your first item. The different parts of life will appear here.</Label></HouseholdCard>}
      <Field label="Search renewals" testID="dashboard-search" value={search} onChangeText={setSearch} placeholder="Find a title, provider, or reference" />
    </View>

    <HouseholdReveal key={`${category ?? 'all'}-${focus}`}>
      {hasFilter && <View style={styles.row}><Label>{filtered.length} matching active {filtered.length === 1 ? 'item' : 'items'}</Label><Button title="Clear filters" variant="secondary" onPress={() => { setCategory(null); setFocus('all'); setSearch(''); }} /></View>}
      {actionItems.length > 0 && <View style={dashboardStyles.section}><HouseholdTitle>Needs your attention</HouseholdTitle><Label subdued>Open an item to review, renew, or close it.</Label>{actionItems.map(item => <ItemRow key={item.id} item={item} today={today} />)}</View>}
      {dateItems.length > 0 && <View style={dashboardStyles.section}><HouseholdTitle>Find the missing date</HouseholdTitle><HouseholdCard tone="lilac"><Label>Unknown stays unknown. Open an item and add a date when you’ve checked its source.</Label></HouseholdCard>{dateItems.map(item => <ItemRow key={item.id} item={item} today={today} />)}</View>}
      {nextGroups.map(group => <View style={dashboardStyles.section} key={group.key}><HouseholdTitle>{group.key === 'next30' ? 'In the next 30 days' : group.key === 'next90' ? '31–90 days away' : 'Further ahead'}</HouseholdTitle>{group.items.map(item => <ItemRow key={item.id} item={item} today={today} />)}</View>)}
      {!filtered.length && <HouseholdCard tone="mint"><HouseholdTitle>{hasFilter ? 'Nothing in this view.' : 'Your fresh start.'}</HouseholdTitle><Label>{hasFilter ? 'Try another space or clear the filters to see everything.' : 'Add your first renewal or responsibility above. Exact dates and missing details will find their place here.'}</Label></HouseholdCard>}
    </HouseholdReveal>

    <AutopilotPanel today={today} />

    <HouseholdCard tone="mint"><Text style={[dashboardStyles.kicker, { color: colors.muted }]}>YOUR LAST SEVEN DAYS</Text><HouseholdTitle>{renewedCount} renewed · {closedCount} closed</HouseholdTitle><Label>{missing.length} {missing.length === 1 ? 'date needs' : 'dates need'} confirmation right now.</Label><Label subdued>Renewal and closure events from saved item history. No scores, no streaks. Removed items aren’t included.</Label></HouseholdCard>
    <Button title="Start weekly reset" variant="secondary" testID="weekly-reset" onPress={() => router.push('/reset-week')} />
    {closed.length > 0 && focus === 'all' && <View style={dashboardStyles.section}><HouseholdTitle>Closed items · {closed.length}</HouseholdTitle>{closed.map(item => <ItemRow key={item.id} item={item} today={today} />)}</View>}
    <HouseholdAccessPanel cloudEnabled={state.mode === 'cloud'} />
    <Label subdued>Capture supports pasted text for review. Photo OCR and push delivery are unavailable in this preview. {state.mode === 'demo' ? 'Your notebook stays on this device.' : 'Cloud writes require server confirmation.'}</Label>
  </Screen>;
}

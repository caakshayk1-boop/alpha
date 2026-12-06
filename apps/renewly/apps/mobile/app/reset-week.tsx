import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { formatDate, type Item } from '@renewly/domain';
import { useStore } from '../src/data/store';
import { Button, Label, Screen, styles } from '../src/ui/components';
import { HouseholdCard, HouseholdReveal, HouseholdTitle, dashboardStyles } from '../src/ui/HouseholdDashboard';
import { useTheme } from '../src/ui/theme';

function reviewKeys(items: Item[]): string[] {
  return items.filter(item => item.status !== 'dismissed').sort((a, b) => {
    const missing = Number(!b.expiresAt || b.status === 'incomplete') - Number(!a.expiresAt || a.status === 'incomplete');
    return missing || (a.expiresAt ?? '').localeCompare(b.expiresAt ?? '') || a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
  }).map(item => item.id);
}

export default function WeeklyReset() {
  const { state } = useStore();
  const { colors } = useTheme();
  // Freeze IDs, not item objects or array positions. Edits show live values; removals cannot shift the next item.
  const [session, setSession] = useState(() => ({ keys: state.mode === 'demo' ? reviewKeys(state.items) : [], index: 0, reviewed: [] as string[], skipped: 0 }));
  const id = session.keys[session.index];
  const item = state.items.find(candidate => candidate.id === id && candidate.status !== 'dismissed');
  const advance = (reviewed: boolean) => setSession(current => ({ ...current, index: current.index + 1, reviewed: reviewed && item ? [...current.reviewed, item.id] : current.reviewed, skipped: current.skipped + (reviewed && item ? 0 : 1) }));
  const restart = () => setSession({ keys: reviewKeys(state.items), index: 0, reviewed: [], skipped: 0 });

  return <Screen title="Weekly reset" subtitle="A little space to look through your notebook." eyebrow="RENEWLY / WEEKLY REVIEW">
    {state.mode !== 'demo' ? <HouseholdCard tone="lilac">
      <HouseholdTitle>Local review only, for now.</HouseholdTitle>
      <Label>Cloud weekly review is unavailable because household permissions are incomplete. Switch to your local notebook in Settings to review its items.</Label>
      <Button title="Weekly review · unavailable in cloud" disabled onPress={() => undefined} />
      <Button title="Open Settings" variant="secondary" onPress={() => router.push('/settings')} />
    </HouseholdCard> : <>
      <Label subdued>Missing details first, then earliest dates. Next item counts a review visit; Skip does not. Visits stay in this open session when you return from an item. They do not mark anything handled or change dates, reminders, or history.</Label>
      <HouseholdReveal key={`${session.index}-${id ?? 'end'}`}>
        {!session.keys.length ? <HouseholdCard tone="mint">
          <HouseholdTitle>Nothing to review yet.</HouseholdTitle>
          <Label>Add a responsibility with its exact date, or leave the date unknown until you check its source.</Label>
          <Button title="Add an item" onPress={() => router.push('/edit')} />
          <Button title="Refresh review list" variant="secondary" onPress={restart} />
        </HouseholdCard> : session.index >= session.keys.length ? <HouseholdCard tone="mint">
          <HouseholdTitle>Reviewed {session.reviewed.length} of {session.keys.length}</HouseholdTitle>
          <Label>{session.skipped} skipped or no longer active. This is a count of review visits in this session, not completed responsibilities.</Label>
          <Label subdued>No review result is saved. Restart uses the active items currently in your notebook.</Label>
          <Button title="Restart review" onPress={restart} />
          <Button title="Back to Today" variant="secondary" onPress={() => router.replace('/')} />
        </HouseholdCard> : <HouseholdCard tone={item?.expiresAt ? 'sky' : 'lilac'}>
          <Text style={[dashboardStyles.kicker, { color: colors.muted }]}>ITEM {session.index + 1} OF {session.keys.length}</Text>
          {item ? <>
            <HouseholdTitle>{item.title}</HouseholdTitle>
            <Label large>{item.expiresAt ? `Exact date: ${item.expiresAt} · ${formatDate(item.expiresAt, state.preferences.locale)}` : 'Date unknown'}</Label>
            <Label subdued>{item.category?.trim() || 'Unsorted'} · Source: {item.source}</Label>
            <Label>{item.expiresAt ? 'Check the saved date against your source. Edit only if something needs changing.' : 'Check the source before adding a date. Unknown can stay unknown.'}</Label>
            <Button title={`Source: ${item.title}`} variant="secondary" onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })} />
            <Button title="Review/edit item" onPress={() => router.push({ pathname: '/edit', params: { id: item.id } })} />
          </> : <>
            <HouseholdTitle>This item is no longer active.</HouseholdTitle>
            <Label>It was removed or closed while this review was open. Continue without counting it as reviewed.</Label>
          </>}
          <View style={styles.row}>
            <Button title="Next item" onPress={() => advance(true)} />
            <Button title="Skip" variant="secondary" onPress={() => advance(false)} />
          </View>
          <Label subdued>{session.reviewed.length} reviewed · {session.skipped} skipped in this session</Label>
        </HouseholdCard>}
      </HouseholdReveal>
    </>}
  </Screen>;
}

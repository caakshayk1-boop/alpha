import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { buildSuggestions } from '@renewly/domain';
import { useStore } from '../data/store';
import { Button, Label, styles } from './components';
import { HouseholdAutopilot, HouseholdTitle, dashboardStyles } from './HouseholdDashboard';

// Local-only, in-memory dismissal lasts across navigation, until the app reloads.
const sessionDismissals = new Set<string>();

export function AutopilotPanel({ today }: { today: string }) {
  const { state } = useStore();
  const [dismissed, setDismissed] = useState(() => new Set(sessionDismissals));
  if (state.mode !== 'demo') return <HouseholdAutopilot>
    <HouseholdTitle>Household Autopilot</HouseholdTitle>
    <Label>Autopilot is unavailable in cloud notebooks until account ownership and shared-item permissions are verified.</Label>
  </HouseholdAutopilot>;

  // Only the current local notebook is authorized here. Never use cloud/shared rows.
  const suggestions = buildSuggestions(state.items, today).filter(suggestion => !dismissed.has(suggestion.id)).slice(0, 3);
  function dismiss(id: string) {
    sessionDismissals.add(id);
    setDismissed(new Set(sessionDismissals));
  }
  return <HouseholdAutopilot>
    <View testID="autopilot-panel" style={styles.stack}>
      <HouseholdTitle>Household Autopilot</HouseholdTitle>
      <Label subdued>Suggestions from your saved local items. Review before making changes. Dismissals last until the app reloads.</Label>
      {suggestions.length === 0 && <Label>No suggestions to review right now.</Label>}
      {suggestions.map(suggestion => {
        const sources = suggestion.evidenceIds.flatMap(id => {
          const item = state.items.find(candidate => candidate.id === id);
          return item ? [item] : [];
        });
        return <View key={suggestion.id} testID={`autopilot-${suggestion.kind}`} style={dashboardStyles.section}>
          <HouseholdTitle>{suggestion.title}</HouseholdTitle>
          <Label>{suggestion.reason}</Label>
          <Label subdued>Saved sources</Label>
          {sources.map(item => <Button key={item.id} title={`Source: ${item.title}`} variant="secondary" onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })} />)}
          {suggestion.kind === 'missing-date' && sources[0] && <Button title="Review date" onPress={() => router.push({ pathname: '/edit', params: { id: sources[0].id } })} />}
          {suggestion.kind === 'possible-duplicate' && <Label subdued>Open each source to compare. Nothing is removed automatically.</Label>}
          {suggestion.proposals.map(proposal => <Button key={proposal.title} title={`Review ${proposal.title}`} onPress={() => router.push({ pathname: '/edit', params: { presetTitle: proposal.title, category: proposal.category } })} />)}
          <Button title="Dismiss for this session" variant="secondary" onPress={() => dismiss(suggestion.id)} />
        </View>;
      })}
    </View>
  </HouseholdAutopilot>;
}

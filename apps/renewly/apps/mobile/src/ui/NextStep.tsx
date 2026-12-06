import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { daysBetween, formatDate } from '@renewly/domain';
import { Button, Label } from './components';
import { useTheme, displayFont } from './theme';
import { useStore } from '../data/store';

import { nextStep } from '../data/nextStep';

export function NextStep({ today }: { today: string }) {
  const { state } = useStore();
  const { colors, dark } = useTheme();
  const item = nextStep(state.items, today);
  const days = item?.expiresAt ? daysBetween(today, item.expiresAt) : null;
  const title = !item ? 'Start small. Feel a little lighter.' : days === null ? 'One less unknown.' : days <= 0 ? 'A little attention, right here.' : 'Give future you a little room.';
  const detail = !item ? 'Add one date you want to keep in sight. You don’t need to sort everything today.' : days === null ? `${item.title} is waiting for a date. Check its source when you have a moment.` : `${item.title} · ${formatDate(item.expiresAt!, state.preferences.locale)}${days === 0 ? ' · today' : days! < 0 ? ` · ${-days!} days overdue` : ` · in ${days} days`}`;
  return <View testID="next-step" style={{ padding: 26, gap: 16, borderRadius: 30, backgroundColor: dark ? '#2B2546' : '#E8E2FF', borderWidth: 1, borderColor: dark ? '#514568' : '#D5C9F1' }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 }}>YOUR NEXT SMALL STEP</Text><Text style={{ color: colors.accent, fontSize: 26 }} accessible={false}>✧</Text></View>
    <Text accessibilityRole="header" style={{ fontFamily: displayFont, fontSize: 32, lineHeight: 38, color: colors.text, letterSpacing: -.7 }}>{title}</Text>
    <Label>{detail}</Label>
    <View style={{ alignSelf: 'flex-start' }}><Button title={item ? days === null ? 'Find this date' : 'Review this renewal' : 'Add my first date'} onPress={() => item ? router.push({ pathname: '/item/[id]', params: { id: item.id } }) : router.push('/edit')} /></View>
    <Label subdued style={{ fontSize: 12 }}>Your choice, always. Nothing renews or pays automatically.</Label>
  </View>;
}

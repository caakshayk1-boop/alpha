import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { daysBetween, formatDate, formatMoney, type Item } from '@renewly/domain';
import { useStore } from '../data/store';
import { direction, displayFont, useTheme } from './theme';
import { Label, styles } from './components';

export function ItemRow({ item, today }: { item: Item; today: string }) {
  const { colors } = useTheme(); const { state } = useStore(); const { locale } = state.preferences;
  const days = item.expiresAt ? daysBetween(today, item.expiresAt) : null;
  const attention = days !== null && days < 0;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}, ${item.expiresAt ? formatDate(item.expiresAt, locale) : 'date needed'}`} onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })} style={({ pressed }) => [{ borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 19, gap: 10, opacity: pressed ? .7 : 1, minHeight: 100 }]}>
    <View style={[styles.row, { justifyContent: 'space-between' }]}><Text style={[direction, { flex: 1, color: colors.text, fontSize: 21, fontFamily: displayFont }]}>{item.title}</Text><Text accessible={false} accessibilityElementsHidden importantForAccessibility="no" style={{ color: colors.muted, fontSize: 22 }}>↗</Text></View>
    <View style={[styles.row, { justifyContent: 'space-between' }]}><Text style={[direction, { color: attention ? colors.danger : colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] }]}>{item.expiresAt ? `${formatDate(item.expiresAt, locale)} · ${days === 0 ? 'today' : days! < 0 ? `${-days!}d overdue` : `in ${days}d`}` : 'Date needed'}</Text>{item.amountMinor !== null && item.currency && <Label>{formatMoney(item.amountMinor, item.currency, locale)}</Label>}</View>
  </Pressable>;
}

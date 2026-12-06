import React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextStyle, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import { t } from '../i18n/en';
import { direction, displayFont, useTheme } from './theme';

export function Label({ children, subdued = false, large = false, testID, style }: { children: React.ReactNode; subdued?: boolean; large?: boolean; testID?: string; style?: StyleProp<TextStyle> }) {
  const { colors } = useTheme();
  return <Text testID={testID} style={[styles.text, direction, { color: subdued ? colors.muted : colors.text, fontSize: large ? 19 : 15 }, style]}>{children}</Text>;
}
export function Heading({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return <Text accessibilityRole="header" style={[styles.heading, direction, { color: colors.text, fontFamily: displayFont }]}>{children}</Text>;
}
export function Button({ title, onPress, variant = 'primary', disabled = false, testID }: { title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; testID?: string }) {
  const { colors } = useTheme();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, { opacity: disabled ? .45 : pressed ? .75 : 1, backgroundColor: variant === 'primary' ? colors.accent : variant === 'danger' ? colors.dangerSoft : colors.soft, borderColor: colors.line }]}>
    <Text style={[styles.buttonText, direction, { color: variant === 'primary' ? colors.accentText : variant === 'danger' ? colors.danger : colors.text }]}>{title}</Text>
  </Pressable>;
}
export function Chip({ title, selected, onPress }: { title: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.chip, { backgroundColor: selected ? colors.accent : colors.surface, borderColor: colors.line }]}><Text style={{ color: selected ? colors.accentText : colors.text, fontSize: 14, fontWeight: '600' }}>{title}</Text></Pressable>;
}
export function Field({ label, value, onChangeText, multiline, placeholder, testID, keyboardType, secureTextEntry }: { label: string; value: string; onChangeText: (value: string) => void; multiline?: boolean; placeholder?: string; testID?: string; keyboardType?: 'default' | 'decimal-pad' | 'email-address' | 'number-pad'; secureTextEntry?: boolean }) {
  const { colors } = useTheme();
  return <View style={styles.field}><Label subdued>{label}</Label><TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.muted} multiline={multiline} keyboardType={keyboardType} secureTextEntry={secureTextEntry} autoCapitalize="none" autoCorrect={false} style={[styles.input, direction, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.line, minHeight: multiline ? 110 : 52, textAlignVertical: multiline ? 'top' : 'center' }]} /></View>;
}
export function Card({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>{children}</View>;
}
export function Notice({ children, error = false, testID }: { children: React.ReactNode; error?: boolean; testID?: string }) {
  const { colors } = useTheme();
  return <View testID={testID} accessibilityLiveRegion={error ? 'assertive' : 'polite'} style={[styles.notice, { backgroundColor: error ? colors.dangerSoft : colors.soft }]}><Label>{children}</Label></View>;
}
export function Screen({ title, subtitle, children, back = true, eyebrow }: { title: string; subtitle?: string; children: React.ReactNode; back?: boolean; eyebrow?: string }) {
  const { colors } = useTheme();
  const path = usePathname();
  const showNavigation = !['/onboarding', '/auth'].includes(path);
  const destinations = [{ path: '/', label: 'Today', symbol: '◷' }, { path: '/capture', label: 'Capture', symbol: '+' }, { path: '/reset-week', label: 'Review', symbol: '✓' }, { path: '/settings', label: 'Settings', symbol: '⚙' }] as const;
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, overflow: 'hidden' }}><View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: -100, right: -90, width: 320, height: 320, borderRadius: 200, backgroundColor: colors.soft, opacity: .45 }} /><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
    <View style={styles.topline}><Label subdued>{eyebrow ?? `${t('brand').toUpperCase()} / NOTEBOOK`}</Label>{back && <Button title={t('back')} variant="secondary" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />}</View>
    <View style={styles.title}><Heading>{title}</Heading>{subtitle && <Label subdued>{subtitle}</Label>}</View>{children}
  </ScrollView></KeyboardAvoidingView>{showNavigation && <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 8, borderWidth: 1, borderRadius: 26, width: '94%', maxWidth: 740, alignSelf: 'center' }}>{destinations.map(destination => <Pressable key={destination.path} accessibilityRole="tab" accessibilityLabel={destination.label} accessibilityState={{ selected: path === destination.path }} onPress={() => router.replace(destination.path)} style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 12, backgroundColor: path === destination.path ? colors.soft : 'transparent' }}><Text style={{ color: path === destination.path ? colors.accent : colors.muted, fontSize: 21 }}>{destination.symbol}</Text><Text style={{ color: path === destination.path ? colors.accent : colors.muted, fontSize: 12, fontWeight: '600' }}>{destination.label}</Text></Pressable>)}</View>}</SafeAreaView>;
}
export function Loading() { const { colors } = useTheme(); return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}><ActivityIndicator color={colors.accent} /></View>; }
export const styles = StyleSheet.create({
  screen: { padding: 22, paddingBottom: 50, gap: 18, maxWidth: 800, width: '100%', alignSelf: 'center', flexGrow: 1 },
  topline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { paddingTop: 12, paddingBottom: 6, gap: 10 }, heading: { fontSize: 39, lineHeight: 44, letterSpacing: -1 },
  text: { fontSize: 15, lineHeight: 23, fontVariant: ['tabular-nums'] }, button: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 26, borderWidth: 1, justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  chip: { minHeight: 46, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 24, justifyContent: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }, stack: { gap: 12 },
  field: { gap: 7 }, input: { fontSize: 16, borderWidth: 1, borderRadius: 12, padding: 14 },
  card: { padding: 24, gap: 14, borderRadius: 26, borderWidth: 1 }, notice: { borderRadius: 18, padding: 14 },
});

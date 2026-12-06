import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { direction, displayFont, useTheme } from './theme';

export type HouseholdTone = 'cream' | 'coral' | 'sky' | 'mint' | 'lilac';
const tones = {
  light: { cream: '#EEE9DE', coral: '#FFDFC6', sky: '#D5EBF6', mint: '#DCEBDC', lilac: '#E8E2FF' },
  dark: { cream: '#403824', coral: '#4B302C', sky: '#233E4D', mint: '#293E30', lilac: '#38314B' },
};

/** A short settle signals a new section/filter result; reduced motion shows the final state. */
export function HouseholdReveal({ children }: { children: React.ReactNode }) {
  const { reduceMotion } = useTheme();
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) { progress.setValue(1); return; }
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: 190, useNativeDriver: Platform.OS !== 'web' });
    animation.start();
    return () => { animation.stop(); };
  }, [progress, reduceMotion]);
  return <Animated.View style={{ opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [.94, 1] }), transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) }], gap: 14 }}>{children}</Animated.View>;
}

export function HouseholdCard({ children, tone = 'cream' }: { children: React.ReactNode; tone?: HouseholdTone }) {
  const { dark } = useTheme();
  return <View style={[dashboardStyles.card, { backgroundColor: tones[dark ? 'dark' : 'light'][tone] }]}>{children}</View>;
}

export function HouseholdTitle({ children, large = false }: { children: React.ReactNode; large?: boolean }) {
  const { colors } = useTheme();
  return <Text accessibilityRole="header" style={[direction, { color: colors.text, fontFamily: displayFont, fontSize: large ? 34 : 26, lineHeight: large ? 40 : 32, letterSpacing: -.6 }]}>{children}</Text>;
}

export function HouseholdFilter({ title, detail, tone, selected, onPress, testID }: { title: string; detail: string; tone: HouseholdTone; selected: boolean; onPress: () => void; testID?: string }) {
  const { colors, dark } = useTheme();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${title}, ${detail}${selected ? ', selected' : ''}`} accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [dashboardStyles.filter, { backgroundColor: tones[dark ? 'dark' : 'light'][tone], borderColor: selected ? colors.text : 'transparent', opacity: pressed ? .75 : 1 }]}>
    <Text style={[direction, { color: colors.text, fontSize: 17, fontWeight: '700' }]}>{title}</Text>
    <Text style={[direction, { color: colors.text, fontSize: 14, lineHeight: 21 }]}>{detail}</Text>
  </Pressable>;
}

/** Integration slot: only real, evidence-backed suggestions should be supplied by the caller. */
export function HouseholdAutopilot({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <HouseholdReveal><HouseholdCard tone="lilac">{children}</HouseholdCard></HouseholdReveal>;
}

export function HouseholdIllustration() {
  const { colors, dark } = useTheme();
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={dashboardStyles.illustration}>
    <View style={[dashboardStyles.sun, { backgroundColor: dark ? '#C69551' : '#F4BB61' }]} />
    <View style={[dashboardStyles.house, { backgroundColor: dark ? '#704B40' : '#E9947A', borderColor: colors.text }]}>
      <View style={[dashboardStyles.window, { backgroundColor: dark ? '#385C6C' : '#C4E4F8' }]} />
      <View style={[dashboardStyles.door, { backgroundColor: dark ? '#394E38' : '#769577' }]} />
    </View>
    <Text style={[dashboardStyles.roof, { color: colors.text }]}>⌂</Text>
  </View>;
}

export const dashboardStyles = StyleSheet.create({
  card: { borderRadius: 28, padding: 24, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  filter: { flexGrow: 1, flexBasis: '44%', minHeight: 90, borderRadius: 22, padding: 17, borderWidth: 2, gap: 7 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroCopy: { flex: 1, gap: 12 },
  kicker: { fontSize: 12, fontWeight: '700', letterSpacing: 1.6 },
  section: { gap: 14, paddingTop: 6 },
  illustration: { width: 86, height: 112, alignSelf: 'flex-end' },
  sun: { width: 31, height: 31, borderRadius: 20, position: 'absolute', right: 0, top: 0 },
  house: { width: 68, height: 61, borderRadius: 9, position: 'absolute', bottom: 7, left: 6, borderWidth: 2 },
  window: { width: 17, height: 17, borderRadius: 4, position: 'absolute', top: 12, left: 10 },
  door: { width: 18, height: 32, borderTopLeftRadius: 10, borderTopRightRadius: 10, position: 'absolute', bottom: 0, right: 10 },
  roof: { position: 'absolute', left: 1, top: -4, fontSize: 98, lineHeight: 100 },
});

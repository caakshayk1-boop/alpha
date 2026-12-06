import React, { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, I18nManager, Platform, useColorScheme } from 'react-native';

export const palettes = {
  light: { bg: '#F6F3EC', surface: '#FFFDF8', text: '#1C2422', muted: '#5D6A64', line: '#DCDED6', accent: '#285C4D', accentText: '#FFFFFF', soft: '#E8E2FF', danger: '#A13D2F', dangerSoft: '#FAE5DD' },
  dark: { bg: '#0C1113', surface: '#151D20', text: '#F3F2E6', muted: '#B0C1B5', line: '#34403D', accent: '#9ED8BB', accentText: '#132719', soft: '#2B2546', danger: '#FFAF98', dangerSoft: '#432B25' },
};
export type ThemeChoice = 'system' | 'light' | 'dark';
const ThemeContext = createContext({ colors: palettes.light, dark: false, reduceMotion: true });
export function ThemeProvider({ choice, children }: { choice: ThemeChoice; children: React.ReactNode }) {
  const system = useColorScheme();
  const dark = choice === 'dark' || (choice === 'system' && system === 'dark');
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(v => { if (mounted) setReduceMotion(v); });
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { mounted = false; listener.remove(); };
  }, []);
  return <ThemeContext.Provider value={{ colors: dark ? palettes.dark : palettes.light, dark, reduceMotion }}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);
export const direction = { textAlign: I18nManager.isRTL ? 'right' as const : 'left' as const, writingDirection: I18nManager.isRTL ? 'rtl' as const : 'ltr' as const };
export const displayFont = Platform.select({ ios: 'Georgia', android: 'serif', web: 'Georgia' });

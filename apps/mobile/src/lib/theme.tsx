import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { vars } from 'nativewind';
import { DARK_VARS, LIGHT_VARS } from './palette';

export type ThemeMode = 'light' | 'dark' | 'system';
const KEY = 'theme_mode';

/** Colours for the few places a class name cannot reach (icons, placeholders, the tab bar). */
const LIGHT = { bg: '#FAF7F5', surface: '#FFFFFF', border: '#E7E5E4', placeholder: '#A8A29E', icon: '#57534E', muted: '#78716C', brand: '#B42318', brandStrong: '#D92D20' };
const DARK = { bg: '#0B0F17', surface: '#111827', border: '#263040', placeholder: '#6B7788', icon: '#B4BECC', muted: '#94A0B2', brand: '#FF8F85', brandStrong: '#E5483B' };
export type ThemeColors = typeof LIGHT;

type Ctx = { mode: ThemeMode; isDark: boolean; c: ThemeColors; setMode: (m: ThemeMode) => void };
const ThemeCtx = createContext<Ctx>({ mode: 'system', isDark: false, c: LIGHT, setMode: () => undefined });

const lightStyle = vars(LIGHT_VARS);
const darkStyle = vars(DARK_VARS);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setModeState(v);
      })
      .catch(() => undefined);
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    SecureStore.setItemAsync(KEY, m).catch(() => undefined);
  }, []);

  // dark mode is switched off for now: the app is always light. To bring it back, restore the line below.
  // const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  void system;
  const isDark = false;
  const value = useMemo<Ctx>(() => ({ mode, isDark, c: isDark ? DARK : LIGHT, setMode }), [mode, isDark, setMode]);

  return (
    <ThemeCtx.Provider value={value}>
      <View className="flex-1 bg-paper" style={isDark ? darkStyle : lightStyle}>
        {children}
      </View>
    </ThemeCtx.Provider>
  );
}

export const useTheme = () => useContext(ThemeCtx);

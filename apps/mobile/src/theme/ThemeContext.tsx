import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lightColors, darkColors, accentPalettes, AccentName, ThemeColors } from './colors';

type ThemeMode = 'light' | 'dark';

const ACCENT_STORAGE_KEY = 'accountiva_mobile_accent';
const MODE_STORAGE_KEY = 'accountiva_mobile_theme_mode';

interface ThemeContextType {
  mode: ThemeMode;
  accent: AccentName;
  colors: ThemeColors;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentName) => void;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(systemScheme === 'dark' ? 'dark' : 'light');
  const [accent, setAccentState] = useState<AccentName>('neutral');

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(MODE_STORAGE_KEY).catch(() => null),
      AsyncStorage.getItem(ACCENT_STORAGE_KEY).catch(() => null),
    ]).then(([savedMode, savedAccent]) => {
      if (!active) return;
      if (savedMode === 'light' || savedMode === 'dark') {
        setModeState(savedMode);
      }
      if (savedAccent && savedAccent in accentPalettes) {
        setAccentState(savedAccent as AccentName);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const setMode = React.useCallback((next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(MODE_STORAGE_KEY, next).catch(() => {});
  }, []);

  const setAccent = React.useCallback((next: AccentName) => {
    setAccentState(next);
    AsyncStorage.setItem(ACCENT_STORAGE_KEY, next).catch(() => {});
  }, []);

  const toggleTheme = React.useCallback(() => {
    setModeState((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      AsyncStorage.setItem(MODE_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const isDark = mode === 'dark';
  const colors = useMemo(() => {
    const base = isDark ? darkColors : lightColors;
    const override = isDark ? accentPalettes[accent].dark : accentPalettes[accent].light;
    return {
      ...base,
      primary: override.primary,
      primaryForeground: override.primaryForeground,
      primaryContainer: override.primaryContainer,
      onPrimaryContainer: override.onPrimaryContainer,
      secondaryContainer: override.secondaryContainer,
      onSecondaryContainer: override.onSecondaryContainer,
      ring: override.ring,
    };
  }, [isDark, accent]);

  const value = useMemo(
    () => ({ mode, accent, colors, toggleTheme, setMode, setAccent, isDark }),
    [mode, accent, colors, toggleTheme, setMode, setAccent, isDark]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}


import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';
import { storage } from './storage';

const light = {
  green: '#1f8a4c',
  greenDark: '#14633a',
  teal: '#14b8a6',
  bg: '#f1faf5',
  card: '#ffffff',
  input: '#ffffff',
  ink: '#0f2e22',
  muted: '#5b7a6c',
  border: '#d6efe3',
  danger: '#c0392b',
  soft: '#e3f6ec', // fondos suaves (éxito, chips)
  warn: '#fff4e0',
  warnInk: '#8a5300',
};

const dark: typeof light = {
  green: '#34c27a',
  greenDark: '#1f8a4c',
  teal: '#2dd4bf',
  bg: '#0b1410',
  card: '#13211b',
  input: '#0f1a15',
  ink: '#e6f4ec',
  muted: '#93b3a4',
  border: '#24382e',
  danger: '#ff6b5e',
  soft: '#163626',
  warn: '#3a2a0d',
  warnInk: '#ffc56b',
};

export type Colors = typeof light;
export type ThemeMode = 'system' | 'light' | 'dark';
export const radius = 16;

function makeStyles(c: Colors) {
  return StyleSheet.create({
    btn: { backgroundColor: c.green, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center' },
    btnOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.green },
    btnDanger: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.danger },
    btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
    label: { color: c.ink, fontWeight: '600', marginBottom: 6 },
    input: {
      backgroundColor: c.input,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: c.ink,
    },
    card: {
      backgroundColor: c.card,
      borderRadius: radius,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: '#000',
      shadowOpacity: 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 1,
    },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      marginRight: 8,
      marginBottom: 8,
    },
    chipOn: { backgroundColor: c.green, borderColor: c.green },
    chipText: { color: c.ink, fontWeight: '600' },
    error: { color: c.danger, marginVertical: 8 },
    h1: { fontSize: 26, fontWeight: '800', color: c.ink },
    h2: { fontSize: 18, fontWeight: '700', color: c.ink },
    text: { color: c.ink },
    bold: { color: c.ink, fontWeight: '700' },
    muted: { color: c.muted },
    row: { flexDirection: 'row', alignItems: 'center' },
  });
}

interface ThemeState {
  colors: Colors;
  s: ReturnType<typeof makeStyles>;
  dark: boolean;
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeState | null>(null);
const KEY = 'ecoprint_theme';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    storage.get(KEY).then((m) => m && setModeState(m as ThemeMode));
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    storage.set(KEY, m);
    // Ajusta también la barra de estado y los diálogos nativos
    Appearance.setColorScheme?.(m === 'system' ? 'auto' : m);
  };

  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  const value = useMemo(() => {
    const colors = isDark ? dark : light;
    return { colors, s: makeStyles(colors), dark: isDark, mode, setMode };
  }, [isDark, mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme debe usarse dentro de ThemeProvider');
  return ctx;
}

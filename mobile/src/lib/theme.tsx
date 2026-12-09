import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Platform, StyleSheet, useColorScheme } from 'react-native';
import { storage } from './storage';

const light = {
  green: '#059669', // acento (texto, íconos, bordes)
  greenDark: '#047857',
  primary: '#059669', // fondos llenos con texto blanco encima
  teal: '#0d9488',
  bg: '#f3f6f4',
  card: '#ffffff',
  input: '#f1f5f3',
  ink: '#0b1f17',
  muted: '#5f7268',
  border: '#e2eae5',
  danger: '#dc2626',
  soft: '#e6f6ee', // fondos suaves (éxito, chips)
  warn: '#fff6e5',
  warnInk: '#8a5300',
  grad: ['#047857', '#0d9488', '#0891b2'] as readonly [string, string, ...string[]], // degradado de la marca
  tabBar: 'rgba(255,255,255,0.96)',
};

const dark: typeof light = {
  green: '#34d399',
  greenDark: '#10b981',
  primary: '#059669',
  teal: '#2dd4bf',
  bg: '#060c0a',
  card: '#0f1915',
  input: '#0b1411',
  ink: '#eaf4ef',
  muted: '#8ea79b',
  border: '#1b2a24',
  danger: '#f87171',
  soft: '#0f271d',
  warn: '#33250b',
  warnInk: '#fcc66a',
  grad: ['#065f46', '#0f766e', '#155e75'] as const,
  tabBar: 'rgba(15,25,21,0.96)',
};

export type Colors = typeof light;
export type ThemeMode = 'system' | 'light' | 'dark';
export const radius = 22;

/** Sombra suave que funciona en web, iOS y Android */
export const shadow = (dark: boolean, strength = 1) =>
  Platform.OS === 'web'
    ? ({ boxShadow: `0 ${6 * strength}px ${22 * strength}px rgba(0,0,0,${dark ? 0.45 : 0.07 * strength})` } as object)
    : {
        shadowColor: '#000',
        shadowOpacity: dark ? 0.4 : 0.08 * strength,
        shadowRadius: 14 * strength,
        shadowOffset: { width: 0, height: 6 * strength },
        elevation: 3 * strength,
      };

function makeStyles(c: Colors, isDark: boolean) {
  return StyleSheet.create({
    btn: { paddingVertical: 15, paddingHorizontal: 20, borderRadius: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
    btnOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.green },
    btnDanger: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.danger },
    btnText: { color: '#fff', fontWeight: '700', fontSize: 16, letterSpacing: 0.2 },
    label: { color: c.ink, fontWeight: '600', marginBottom: 6, fontSize: 14 },
    input: {
      backgroundColor: c.input,
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 16,
      color: c.ink,
    },
    card: {
      backgroundColor: c.card,
      borderRadius: radius,
      padding: 18,
      borderWidth: 1,
      borderColor: c.border,
      ...shadow(isDark),
    },
    chip: {
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      marginRight: 8,
      marginBottom: 8,
    },
    chipOn: { backgroundColor: c.primary, borderColor: c.primary },
    chipText: { color: c.ink, fontWeight: '600' },
    error: { color: c.danger, marginVertical: 8 },
    h1: { fontSize: 30, fontWeight: '800', color: c.ink, letterSpacing: -0.6 },
    h2: { fontSize: 19, fontWeight: '700', color: c.ink, letterSpacing: -0.3 },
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
    return { colors, s: makeStyles(colors, isDark), dark: isDark, mode, setMode };
  }, [isDark, mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme debe usarse dentro de ThemeProvider');
  return ctx;
}

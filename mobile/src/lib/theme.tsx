import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Platform, StyleSheet, useColorScheme } from 'react-native';
import { storage } from './storage';

const light = {
  green: '#1F7A4D', // acento (texto, íconos, bordes)
  greenDark: '#17603C',
  primary: '#1F7A4D', // fondos llenos con texto blanco encima
  teal: '#0E7C86',
  bg: '#F1F8F3', // menta muy suave, no blanco puro
  card: '#ffffff',
  input: '#F6FAF7',
  ink: '#123323',
  muted: '#5B7A68',
  border: '#DCEBE1',
  danger: '#C2410C',
  soft: '#DDF3E5',
  warn: '#FFF6D6',
  warnInk: '#6B5200',
  // Pasteles con significado fijo: amarillo = botellas, azul = impacto, durazno = racha/perfil, lila = premios
  yellow: '#FFF6D6',
  yellowInk: '#6B5200',
  yellowBar: '#F2B705',
  blue: '#E3EEFF',
  blueInk: '#1E3F78',
  peach: '#FFE9E1',
  peachInk: '#7A2714',
  lilac: '#EDE6FF',
  lilacInk: '#3E2A80',
  grad: ['#1F7A4D', '#1F7A4D'] as readonly [string, string, ...string[]],
  tabBar: '#ffffff',
};

const dark: typeof light = {
  green: '#5FD39A',
  greenDark: '#3FB57C',
  primary: '#1F7A4D',
  teal: '#4FC3CC',
  bg: '#0B1611',
  card: '#13221A',
  input: '#0F1C15',
  ink: '#E6F2EA',
  muted: '#8FAA9A',
  border: '#22352B',
  danger: '#FB923C',
  soft: '#183326',
  warn: '#2E2608',
  warnInk: '#F7D774',
  yellow: '#2E2608',
  yellowInk: '#F7D774',
  yellowBar: '#E0A800',
  blue: '#14243D',
  blueInk: '#A9C7F5',
  peach: '#36190F',
  peachInk: '#F6B8A3',
  lilac: '#231B3D',
  lilacInk: '#C9B8FA',
  grad: ['#1F7A4D', '#1F7A4D'] as const,
  tabBar: '#13221A',
};

export type Colors = typeof light;
export type ThemeMode = 'system' | 'light' | 'dark';
export const radius = 18;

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

function makeStyles(c: Colors) {
  return StyleSheet.create({
    btn: {
      paddingVertical: 15,
      paddingHorizontal: 20,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 8,
    },
    btnOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.green },
    btnDanger: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.danger },
    btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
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
    h1: { fontSize: 28, fontWeight: '700', color: c.ink, letterSpacing: -0.8 },
    h2: { fontSize: 18, fontWeight: '600', color: c.ink, letterSpacing: -0.3 },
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

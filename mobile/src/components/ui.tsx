import { ComponentProps, ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { shadow, useTheme } from '../lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export { Ionicons };

export const notify = (title: string, msg: string) =>
  Platform.OS === 'web' ? window.alert(`${title}\n\n${msg}`) : Alert.alert(title, msg);

export const confirm = (title: string, msg: string): Promise<boolean> =>
  Platform.OS === 'web'
    ? Promise.resolve(window.confirm(`${title}\n\n${msg}`))
    : new Promise((res) =>
        Alert.alert(title, msg, [
          { text: 'Cancelar', style: 'cancel', onPress: () => res(false) },
          { text: 'Sí', style: 'destructive', onPress: () => res(true) },
        ]),
      );

export function Button({
  title,
  onPress,
  loading,
  variant = 'primary',
  disabled,
  style,
  color,
  icon,
}: {
  color?: string; // color del texto/borde en variantes outline (ej. blanco sobre fondo verde)
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'primary' | 'outline' | 'danger' | 'ghost';
  disabled?: boolean;
  style?: ViewStyle;
  icon?: IconName;
}) {
  const { s, colors } = useTheme();
  const primary = variant === 'primary';
  const tint = primary ? '#fff' : color ?? (variant === 'danger' ? colors.danger : colors.green);
  const content = loading ? (
    <ActivityIndicator color={tint} />
  ) : (
    <>
      {icon ? <Ionicons name={icon} size={19} color={tint} /> : null}
      <Text style={[s.btnText, { color: tint }]}>{title}</Text>
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        { borderRadius: 16, overflow: 'hidden' },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
        style,
      ]}
    >
      {primary ? (
        <LinearGradient colors={colors.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.btn}>
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            s.btn,
            variant === 'outline' && s.btnOutline,
            variant === 'danger' && s.btnDanger,
            variant === 'ghost' && { backgroundColor: colors.soft },
            variant !== 'ghost' && color ? { borderColor: color } : null,
          ]}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

export function Input(props: TextInputProps & { label?: string; hint?: string }) {
  const { s, colors } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      {props.label ? <Text style={s.label}>{props.label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.muted}
        accessibilityLabel={props.label}
        {...props}
        onFocus={(e) => {
          setFocus(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          props.onBlur?.(e);
        }}
        style={[s.input, focus && { borderColor: colors.green }, props.style]}
      />
      {props.hint ? <Text style={[s.muted, { fontSize: 12, marginTop: 5 }]}>{props.hint}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle | ViewStyle[] }) {
  const { s } = useTheme();
  return <View style={[s.card, style as ViewStyle]}>{children}</View>;
}

/** Tarjeta destacada con el degradado de la marca (saldo, encabezados) */
export function GradientCard({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors, dark } = useTheme();
  return (
    <View style={[{ borderRadius: 26 }, shadow(dark, 1.4), style]}>
      <LinearGradient
        colors={colors.grad}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 26, padding: 22, overflow: 'hidden' }}
      >
        {/* Círculos decorativos */}
        <View style={{ position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: '#ffffff14', top: -70, right: -50 }} />
        <View style={{ position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: '#ffffff0d', bottom: -50, left: -30 }} />
        {children}
      </LinearGradient>
    </View>
  );
}

/** Ícono dentro de un círculo de color suave: motivo visual de toda la app */
export function IconCircle({ name, size = 44, color, bg }: { name: IconName; size?: number; color?: string; bg?: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2.6,
        backgroundColor: bg ?? colors.soft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={name} size={size * 0.5} color={color ?? colors.green} />
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const { s } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[s.chip, selected && s.chipOn]}
    >
      <Text style={[s.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

/** Selector de una opción con chips (carrera, nivel, rol…) */
export function ChipSelect<T extends string | number>({
  label,
  options,
  value,
  onChange,
  format = String,
}: {
  label?: string;
  options: T[];
  value: T | null | undefined;
  onChange: (v: T) => void;
  format?: (v: T) => string;
}) {
  const { s } = useTheme();
  return (
    <View style={{ marginBottom: 8 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {options.map((o) => (
          <Chip key={String(o)} label={format(o)} selected={o === value} onPress={() => onChange(o)} />
        ))}
      </View>
    </View>
  );
}

export function Loading() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.green} />
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  const { s } = useTheme();
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={s.error}>
      {children}
    </Text>
  );
}

/** Contenedor con scroll centrado, título grande opcional y "jalar para actualizar" */
export function Screen({
  children,
  onRefresh,
  maxWidth = 680,
  title,
  subtitle,
  right,
}: {
  children: ReactNode;
  onRefresh?: () => Promise<unknown>;
  maxWidth?: number;
  title?: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  const { colors, s } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 18, paddingBottom: 120, maxWidth, width: '100%', alignSelf: 'center' }}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.green}
            colors={[colors.green]}
            onRefresh={async () => {
              setRefreshing(true);
              await onRefresh().catch(() => {});
              setRefreshing(false);
            }}
          />
        ) : undefined
      }
    >
      {title ? (
        <View style={[s.row, { justifyContent: 'space-between', marginTop: Platform.OS === 'web' ? 8 : 36, marginBottom: 18 }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.h1} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text style={[s.muted, { marginTop: 2 }]}>{subtitle}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </ScrollView>
  );
}

export function Avatar({ name, photo, size = 72 }: { name?: string; photo?: string | null; size?: number }) {
  const { colors } = useTheme();
  const initials = (name ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  const ring = 3;
  return (
    <LinearGradient
      colors={colors.grad}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2, padding: ring, alignItems: 'center', justifyContent: 'center' }}
    >
      {photo ? (
        <Image
          source={{ uri: photo }}
          accessibilityLabel={`Foto de ${name}`}
          style={{ width: size - ring * 2, height: size - ring * 2, borderRadius: size / 2, borderWidth: 2, borderColor: colors.card }}
        />
      ) : (
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: size / 2.7 }}>{initials}</Text>
      )}
    </LinearGradient>
  );
}

export function ProgressBar({ value, max, color, height = 10 }: { value: number; max: number; color?: string; height?: number }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const track = color === '#fff' ? '#ffffff33' : colors.border;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max, now: value }}
      style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}
    >
      {color ? (
        <View style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: height / 2 }} />
      ) : (
        <LinearGradient
          colors={[colors.green, colors.teal]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ width: `${pct}%`, height: '100%', borderRadius: height / 2 }}
        />
      )}
    </View>
  );
}

const isIconName = (v: string): v is IconName => v in Ionicons.glyphMap;

export function Stat({ label, value, icon, tint }: { label: string; value: string | number; icon?: string; tint?: string }) {
  const { colors, s } = useTheme();
  return (
    <View style={[s.card, { flex: 1, padding: 14, minWidth: 90, gap: 10 }]}>
      {icon ? (
        isIconName(icon) ? (
          <IconCircle name={icon} size={38} color={tint ?? colors.green} />
        ) : (
          <Text style={{ fontSize: 22 }}>{icon}</Text>
        )
      ) : null}
      <View>
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 }}>{value}</Text>
        <Text style={[s.muted, { fontSize: 13 }]}>{label}</Text>
      </View>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  const { s } = useTheme();
  return (
    <View style={[s.row, { justifyContent: 'space-between', marginTop: 24, marginBottom: 12 }]}>
      <Text style={s.h2} accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}

/** Fila de menú con ícono, título, subtítulo y flecha */
export function ListItem({
  icon,
  title,
  subtitle,
  onPress,
  tint,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
  tint?: string;
}) {
  const { s, colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.card, s.row, { gap: 14, padding: 14, marginBottom: 10 }, pressed && { opacity: 0.85 }]}
    >
      <IconCircle name={icon} size={42} color={tint} />
      <View style={{ flex: 1 }}>
        <Text style={s.bold}>{title}</Text>
        {subtitle ? <Text style={[s.muted, { fontSize: 13 }]}>{subtitle}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

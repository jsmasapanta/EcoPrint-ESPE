import { ReactNode, useState } from 'react';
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
import { useTheme } from '../lib/theme';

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
}: {
  color?: string; // color del texto/borde en variantes outline (ej. blanco sobre fondo verde)
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'primary' | 'outline' | 'danger';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const { s, colors } = useTheme();
  const tint = color ?? (variant === 'danger' ? colors.danger : colors.green);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        variant === 'outline' && s.btnOutline,
        variant === 'danger' && s.btnDanger,
        variant !== 'primary' && color ? { borderColor: color } : null,
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#fff' : tint} />
      ) : (
        <Text style={[s.btnText, variant !== 'primary' && { color: tint }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Input(props: TextInputProps & { label?: string; hint?: string }) {
  const { s, colors } = useTheme();
  return (
    <View style={{ marginBottom: 12 }}>
      {props.label ? <Text style={s.label}>{props.label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.muted}
        accessibilityLabel={props.label}
        {...props}
        style={[s.input, props.style]}
      />
      {props.hint ? <Text style={[s.muted, { fontSize: 12, marginTop: 4 }]}>{props.hint}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle | ViewStyle[] }) {
  const { s } = useTheme();
  return <View style={[s.card, style as ViewStyle]}>{children}</View>;
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const { s } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[s.chip, selected && s.chipOn]}>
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

/** Contenedor con scroll centrado y "jalar para actualizar" */
export function Screen({
  children,
  onRefresh,
  maxWidth = 680,
}: {
  children: ReactNode;
  onRefresh?: () => Promise<unknown>;
  maxWidth?: number;
}) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth, width: '100%', alignSelf: 'center' }}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.green}
            onRefresh={async () => {
              setRefreshing(true);
              await onRefresh().catch(() => {});
              setRefreshing(false);
            }}
          />
        ) : undefined
      }
    >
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
  return photo ? (
    <Image
      source={{ uri: photo }}
      accessibilityLabel={`Foto de ${name}`}
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: colors.green }}
    />
  ) : (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.green,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size / 2.6 }}>{initials}</Text>
    </View>
  );
}

export function ProgressBar({ value, max, color }: { value: number; max: number; color?: string }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.border, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: color ?? colors.green, borderRadius: 5 }} />
    </View>
  );
}

export function Stat({ label, value, icon }: { label: string; value: string | number; icon?: string }) {
  const { colors, s } = useTheme();
  return (
    <View
      style={{ flex: 1, backgroundColor: colors.soft, borderRadius: 14, padding: 12, alignItems: 'center', minWidth: 90 }}
    >
      {icon ? <Text style={{ fontSize: 20 }}>{icon}</Text> : null}
      <Text style={{ fontSize: 20, fontWeight: '800', color: colors.green }}>{value}</Text>
      <Text style={[s.muted, { fontSize: 12, textAlign: 'center' }]}>{label}</Text>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  const { s } = useTheme();
  return (
    <View style={[s.row, { justifyContent: 'space-between', marginTop: 20, marginBottom: 10 }]}>
      <Text style={s.h2}>{children}</Text>
      {right}
    </View>
  );
}

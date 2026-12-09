import { ComponentProps, ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
  ImageBackground,
  ImageSourcePropType,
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
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export { Ionicons };

/** Fotos de Unsplash incluidas en la app (créditos en assets/fotos/CREDITOS.md) */
export const FOTOS = {
  cordillera: require('../../assets/fotos/cordillera.jpg'),
  bosque: require('../../assets/fotos/bosque.jpg'),
  impresora3d: require('../../assets/fotos/impresora3d.jpg'),
  planta: require('../../assets/fotos/planta.jpg'),
  botella: require('../../assets/fotos/botella.jpg'),
  botellas: require('../../assets/fotos/botellas.jpg'),
  contenedores: require('../../assets/fotos/contenedores.jpg'),
};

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
  const tint = primary ? '#fff' : (color ?? (variant === 'danger' ? colors.danger : colors.green));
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
        { borderRadius: 14, overflow: 'hidden' },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.9, transform: [{ scale: 0.97 }] },
        style,
      ]}
    >
      {primary ? (
        <View style={[s.btn, { backgroundColor: colors.primary }]}>{content}</View>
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

/** Tarjeta con foto real de fondo y un velo oscuro para que el texto blanco se lea bien */
export function PhotoCard({
  children,
  style,
  image = FOTOS.cordillera,
  veil = 0.45,
}: {
  children: ReactNode;
  style?: ViewStyle;
  image?: ImageSourcePropType;
  veil?: number;
}) {
  return (
    <ImageBackground
      source={image}
      resizeMode="cover"
      style={[{ borderRadius: 22, overflow: 'hidden' }, style]}
      imageStyle={{ borderRadius: 22 }}
    >
      <View style={{ backgroundColor: `rgba(14,74,46,${veil})`, padding: 20 }}>{children}</View>
    </ImageBackground>
  );
}

/** Número que sube animado desde 0 (puntos, botellas) */
export function CountUp({ value, style }: { value: number; style?: any }) {
  const [anim] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setShown(Math.round(v)));
    Animated.timing(anim, {
      toValue: value,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    return () => anim.removeListener(id);
  }, [value, anim]);
  return <Text style={style}>{shown}</Text>;
}

/** Confeti simple con Animated (sin librerías): se muestra al ganar puntos */
export function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 22 }, (_, i) => ({
      x: Math.random() * 100,
      color: ['#1F7A4D', '#F2B705', '#5B8DEF', '#F08A6B', '#9B7BEA'][i % 5],
      delay: Math.random() * 250,
      fall: new Animated.Value(0),
    })),
  );
  useEffect(() => {
    Animated.stagger(
      15,
      pieces.map((p) =>
        Animated.timing(p.fall, {
          toValue: 1,
          duration: 1400,
          delay: p.delay,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [pieces]);
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 220,
        overflow: 'hidden',
      }}
    >
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: `${p.x}%`,
            top: -12,
            width: 8,
            height: 12,
            borderRadius: 2,
            backgroundColor: p.color,
            opacity: p.fall.interpolate({
              inputRange: [0, 0.8, 1],
              outputRange: [1, 1, 0],
            }),
            transform: [
              {
                translateY: p.fall.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 220],
                }),
              },
              {
                rotate: p.fall.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 260}deg`],
                }),
              },
            ],
          }}
        />
      ))}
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
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[s.chip, selected && s.chipOn]}>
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
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: colors.bg,
      }}
    >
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
      contentContainerStyle={{
        padding: 18,
        paddingBottom: 40,
        maxWidth,
        width: '100%',
        alignSelf: 'center',
      }}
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
        <View
          style={[
            s.row,
            {
              justifyContent: 'space-between',
              marginTop: Platform.OS === 'web' ? 8 : 36,
              marginBottom: 18,
            },
          ]}
        >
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
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.peach,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: colors.card,
        overflow: 'hidden',
      }}
    >
      {photo ? (
        <Image source={{ uri: photo }} accessibilityLabel={`Foto de ${name}`} style={{ width: size, height: size }} />
      ) : (
        <Text
          style={{
            color: colors.peachInk,
            fontWeight: '700',
            fontSize: size / 2.7,
          }}
        >
          {initials}
        </Text>
      )}
    </View>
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
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: track,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width: `${pct}%`,
          height: '100%',
          backgroundColor: color ?? colors.green,
          borderRadius: height / 2,
        }}
      />
    </View>
  );
}

const isIconName = (v: string): v is IconName => v in Ionicons.glyphMap;

type Tone = 'yellow' | 'blue' | 'peach' | 'lilac';

export function Stat({
  label,
  value,
  icon,
  tint,
  tone,
}: {
  label: string;
  value: string | number;
  icon?: string;
  tint?: string;
  tone?: Tone;
}) {
  const { colors, s } = useTheme();
  const bg = tone ? colors[tone] : undefined;
  const ink = tone ? colors[`${tone}Ink`] : colors.ink;
  if (tone) tint = ink;
  return (
    <View style={[s.card, { flex: 1, padding: 14, minWidth: 90, gap: 10 }, bg ? { backgroundColor: bg, borderColor: bg } : null]}>
      {icon ? (
        isIconName(icon) ? (
          <IconCircle name={icon} size={38} color={tint ?? colors.green} bg={bg ? '#ffffff80' : undefined} />
        ) : (
          <Text style={{ fontSize: 22 }}>{icon}</Text>
        )
      ) : null}
      <View>
        <Text
          style={{
            fontSize: 22,
            fontWeight: '700',
            color: ink,
            letterSpacing: -0.5,
          }}
        >
          {value}
        </Text>
        <Text style={[s.muted, { fontSize: 13 }, tone ? { color: ink } : null]}>{label}</Text>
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
      style={({ pressed }) => [s.card, s.row, { gap: 14, padding: 14, marginBottom: 10 }, pressed && { transform: [{ scale: 0.98 }] }]}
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

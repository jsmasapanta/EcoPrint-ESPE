import { useCallback, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api, Product, RecyclingStatus } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import {
  Avatar,
  Button,
  Card,
  ErrorText,
  GradientCard,
  IconCircle,
  Ionicons,
  ListItem,
  ProgressBar,
  Screen,
  SectionTitle,
  Stat,
} from '../../components/ui';

// Estimación: botella de 25 g; 1 kg de PET reciclado evita 1,5 kg de CO2
const co2 = (bottles: number) => Math.round(bottles * 0.025 * 1.5 * 100) / 100;

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
};

export default function Home() {
  const { user, refresh } = useAuth();
  const { colors, s } = useTheme();
  const [status, setStatus] = useState<RecyclingStatus | null>(null);
  const [prizes, setPrizes] = useState<Product[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [st, pr, n] = await Promise.all([
        api<RecyclingStatus>('/recycling/status'),
        api<Product[]>('/products?prizes=1'),
        api<{ unread: number }>('/notifications/mine'),
        refresh(),
      ]);
      setStatus(st);
      setPrizes(pr);
      setUnread(n.unread);
    } catch (e: any) {
      setError(e.message);
    }
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!user) return null;
  const points = user.points;
  // Siguiente premio que aún no alcanza (motiva a seguir reciclando)
  const next = prizes.find((p) => (p.pointsCost ?? 0) > points);
  const affordable = prizes.filter((p) => (p.pointsCost ?? Infinity) <= points).length;
  const staff = user.role === 'ADMIN' || user.role === 'OPERATOR';
  const bottles = status?.totalBottles ?? 0;

  return (
    <Screen onRefresh={load}>
      {/* Encabezado */}
      <View style={[s.row, { gap: 14, marginBottom: 20, marginTop: Platform.OS === 'web' ? 4 : 32 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mi perfil" onPress={() => router.push('/profile')}>
          <Avatar name={user.name} photo={user.photo} size={52} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[s.muted, { fontSize: 14 }]}>{greeting()} 👋</Text>
          <Text style={[s.h1, { fontSize: 24 }]} numberOfLines={1}>
            {user.name.split(' ')[0]}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Avisos, ${unread} sin leer`}
          onPress={() => router.push('/avisos')}
          style={[s.card, { width: 48, height: 48, padding: 0, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }]}
        >
          <Ionicons name="notifications-outline" size={23} color={colors.ink} />
          {unread > 0 ? (
            <View
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                backgroundColor: colors.danger,
                borderRadius: 10,
                minWidth: 20,
                height: 20,
                paddingHorizontal: 5,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: colors.bg,
              }}
            >
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{unread}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* Saldo de puntos */}
      <GradientCard>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={{ color: '#ffffffcc', fontWeight: '600', fontSize: 15 }}>Tus puntos</Text>
          <View style={{ backgroundColor: '#ffffff26', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>♻ EcoPrint</Text>
          </View>
        </View>
        <View style={[s.row, { alignItems: 'flex-end', gap: 6, marginTop: 4 }]}>
          <Text style={{ color: '#fff', fontSize: 56, fontWeight: '900', letterSpacing: -2 }}>{points}</Text>
          <Text style={{ color: '#ffffffcc', fontSize: 18, fontWeight: '700', marginBottom: 12 }}>pts</Text>
        </View>
        <Text style={{ color: '#ffffffe6', fontSize: 14 }}>
          {affordable > 0
            ? `¡Ya puedes reclamar ${affordable} premio${affordable > 1 ? 's' : ''}! 🎉`
            : 'Recicla para alcanzar tu primer premio'}
        </Text>
        {next ? (
          <View style={{ marginTop: 16, backgroundColor: '#00000022', borderRadius: 16, padding: 12 }}>
            <Text style={{ color: '#fff', marginBottom: 8, fontSize: 13 }}>
              Te faltan <Text style={{ fontWeight: '800' }}>{(next.pointsCost ?? 0) - points} pts</Text> para «{next.name}»
            </Text>
            <ProgressBar value={points} max={next.pointsCost ?? 1} color="#fff" height={8} />
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/tienda')}
          style={({ pressed }) => [
            s.row,
            {
              marginTop: 16,
              backgroundColor: '#fff',
              borderRadius: 14,
              paddingVertical: 13,
              justifyContent: 'center',
              gap: 8,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Ionicons name="gift" size={18} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 15 }}>Ver premios</Text>
        </Pressable>
      </GradientCard>
      <ErrorText>{error}</ErrorText>

      {/* Botellas de hoy */}
      {status ? (
        <Card style={{ marginTop: 16, ...(status.blocked ? { backgroundColor: colors.warn, borderColor: colors.warn } : {}) }}>
          <View style={[s.row, { gap: 12, marginBottom: 12 }]}>
            <IconCircle
              name={status.blocked ? 'lock-closed' : 'water'}
              color={status.blocked ? colors.warnInk : colors.teal}
              bg={status.blocked ? '#00000014' : undefined}
            />
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>Botellas de hoy</Text>
              <Text style={[s.muted, { fontSize: 13 }, status.blocked && { color: colors.warnInk }]}>
                {status.blocked ? 'Se activa mañana a las 00:00' : `+${status.pointsPerBottle} pts por botella`}
              </Text>
            </View>
            <Text style={{ fontSize: 24, fontWeight: '900', color: status.blocked ? colors.warnInk : colors.ink }}>
              {status.todayCount}
              <Text style={[s.muted, { fontSize: 16, fontWeight: '700' }]}>/{status.dailyLimit}</Text>
            </Text>
          </View>
          {/* Una pastilla por botella: se ve de un vistazo cuántas quedan */}
          <View style={{ flexDirection: 'row', gap: 5 }}>
            {Array.from({ length: status.dailyLimit }).map((_, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: i < status.todayCount ? (status.blocked ? colors.warnInk : colors.green) : colors.border,
                }}
              />
            ))}
          </View>
          <Text style={[s.muted, { marginTop: 12 }, status.blocked && { color: colors.warnInk }]}>
            {status.blocked
              ? '🔒 Llegaste al máximo de hoy. Tu escáner se activará mañana para que sigas sumando puntos.'
              : `Puedes registrar ${status.remaining} botella${status.remaining === 1 ? '' : 's'} más hoy.`}
          </Text>
          {!status.blocked ? (
            <Button title="Reciclar ahora" icon="scan" onPress={() => router.push('/scan')} style={{ marginTop: 14 }} />
          ) : null}
        </Card>
      ) : null}

      {/* Mi impacto */}
      <SectionTitle>Mi impacto</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Stat icon="leaf" value={bottles} label="botellas recicladas" />
        <Stat icon="earth" tint={colors.teal} value={`${co2(bottles)} kg`} label="CO₂ evitado" />
      </View>

      <SectionTitle>Explorar</SectionTitle>
      <ListItem icon="trophy" tint="#f59e0b" title="Ranking del mes" subtitle="Mira quién recicla más en la ESPE" onPress={() => router.push('/ranking')} />
      <ListItem icon="location" tint={colors.teal} title="Puntos verdes" subtitle="Encuentra el contenedor más cercano" onPress={() => router.push('/mapa')} />
      {staff ? (
        <ListItem
          icon="settings"
          tint="#6366f1"
          title="Panel de administración"
          subtitle={user.role === 'ADMIN' ? 'Estudiantes, productos y estadísticas' : 'Pedidos y cupones'}
          onPress={() => router.push('/admin')}
        />
      ) : null}
    </Screen>
  );
}

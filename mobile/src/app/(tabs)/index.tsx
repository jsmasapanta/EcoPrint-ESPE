import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api, Product, RecyclingStatus } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { Avatar, Button, Card, ErrorText, ProgressBar, Screen, Stat } from '../../components/ui';

// Estimación: botella de 25 g; 1 kg de PET reciclado evita 1,5 kg de CO2
const co2 = (bottles: number) => Math.round(bottles * 0.025 * 1.5 * 100) / 100;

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

  return (
    <Screen onRefresh={load}>
      <View style={[s.row, { gap: 14, marginBottom: 16 }]}>
        <Avatar name={user.name} photo={user.photo} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={s.muted}>Hola 👋</Text>
          <Text style={s.h2} numberOfLines={1}>
            {user.name.split(' ')[0]}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Avisos, ${unread} sin leer`}
          onPress={() => router.push('/avisos')}
          style={{ padding: 8 }}
        >
          <Text style={{ fontSize: 26 }}>🔔</Text>
          {unread > 0 ? (
            <View
              style={{
                position: 'absolute',
                top: 2,
                right: 2,
                backgroundColor: colors.danger,
                borderRadius: 10,
                minWidth: 20,
                paddingHorizontal: 5,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{unread}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* Saldo de puntos */}
      <Card style={{ backgroundColor: colors.green, borderColor: colors.green }}>
        <Text style={{ color: '#ffffffcc', fontWeight: '600' }}>Tus puntos</Text>
        <Text style={{ color: '#fff', fontSize: 48, fontWeight: '900' }}>{points}</Text>
        <Text style={{ color: '#ffffffdd' }}>
          {affordable > 0
            ? `¡Ya puedes reclamar ${affordable} premio${affordable > 1 ? 's' : ''}! 🎉`
            : 'Recicla para alcanzar tu primer premio'}
        </Text>
        {next ? (
          <View style={{ marginTop: 14 }}>
            <Text style={{ color: '#fff', marginBottom: 6 }}>
              Te faltan <Text style={{ fontWeight: '800' }}>{(next.pointsCost ?? 0) - points} pts</Text> para «{next.name}»
            </Text>
            <ProgressBar value={points} max={next.pointsCost ?? 1} color="#fff" />
          </View>
        ) : null}
        <Button
          title="Ver premios"
          variant="outline"
          color="#fff"
          onPress={() => router.push('/tienda')}
          style={{ marginTop: 14 }}
        />
      </Card>
      <ErrorText>{error}</ErrorText>

      {/* Botellas de hoy */}
      {status ? (
        <Card style={{ marginTop: 16, ...(status.blocked ? { backgroundColor: colors.warn, borderColor: colors.warn } : {}) }}>
          <View style={[s.row, { justifyContent: 'space-between', marginBottom: 8 }]}>
            <Text style={s.h2}>Botellas de hoy</Text>
            <Text style={[s.bold, { color: status.blocked ? colors.warnInk : colors.green }]}>
              {status.todayCount} / {status.dailyLimit}
            </Text>
          </View>
          <ProgressBar value={status.todayCount} max={status.dailyLimit} color={status.blocked ? colors.warnInk : undefined} />
          <Text style={[s.muted, { marginTop: 8 }, status.blocked && { color: colors.warnInk }]}>
            {status.blocked
              ? '🔒 Llegaste al máximo de hoy. Tu escáner se activará mañana a las 00:00 para que sigas sumando puntos.'
              : `Puedes registrar ${status.remaining} botella${status.remaining === 1 ? '' : 's'} más hoy (+${status.pointsPerBottle} pts c/u).`}
          </Text>
          {!status.blocked ? (
            <Button title="📷  Reciclar ahora" onPress={() => router.push('/scan')} style={{ marginTop: 12 }} />
          ) : null}
        </Card>
      ) : null}

      {/* Mi impacto */}
      <Text style={[s.h2, { marginTop: 20, marginBottom: 10 }]}>Mi impacto 🌱</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat icon="🧴" value={status?.totalBottles ?? 0} label="botellas" />
        <Stat icon="🌎" value={`${co2(status?.totalBottles ?? 0)} kg`} label="CO₂ evitado" />
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
        <Button title="🏆 Ranking" variant="outline" onPress={() => router.push('/ranking')} style={{ flex: 1 }} />
        <Button title="🗺️ Puntos verdes" variant="outline" onPress={() => router.push('/mapa')} style={{ flex: 1 }} />
      </View>
      {staff ? (
        <Button title="⚙️ Panel de administración" onPress={() => router.push('/admin')} style={{ marginTop: 12 }} />
      ) : null}
    </Screen>
  );
}

import { useCallback, useState } from 'react';
import { Image, ImageBackground, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Achievements, api, Product, RecyclingStatus } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import {
  Avatar,
  Card,
  CountUp,
  ErrorText,
  FOTOS,
  IconCircle,
  Ionicons,
  ListItem,
  PhotoCard,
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
  const [ach, setAch] = useState<Achievements | null>(null);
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
      api<Achievements>('/recycling/achievements').then(setAch).catch(() => {});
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
      {/* Marca */}
      <View style={[s.row, { gap: 8, marginTop: Platform.OS === 'web' ? 4 : 30, marginBottom: 14 }]}>
        <Image source={require('../../../assets/splash-icon.png')} style={{ width: 26, height: 26 }} accessibilityLabel="Logo de EcoPrint" />
        <Text style={{ color: colors.green, fontWeight: '600', letterSpacing: 4, fontSize: 13 }}>ECOPRINT · ESPE</Text>
      </View>
      {/* Encabezado */}
      <View
        style={[
          s.row,
          {
            gap: 14,
            marginBottom: 20,
            marginTop: 0,
          },
        ]}
      >
        <Pressable accessibilityRole="button" accessibilityLabel="Mi perfil" onPress={() => router.push('/profile')}>
          <Avatar name={user.name} photo={user.photo} size={52} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[s.muted, { fontSize: 14 }]}>{greeting()}</Text>
          <Text style={[s.h1, { fontSize: 24 }]} numberOfLines={1}>
            {user.name.split(' ')[0]}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Avisos, ${unread} sin leer`}
          onPress={() => router.push('/avisos')}
          style={[
            s.card,
            {
              width: 48,
              height: 48,
              padding: 0,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
            },
          ]}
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

      {/* Saldo de puntos sobre foto real */}
      <PhotoCard veil={0.55}>
        <Text style={{ color: '#ffffffd9', fontWeight: '500', fontSize: 14 }}>Tus puntos</Text>
        <View style={[s.row, { alignItems: 'flex-end', gap: 6 }]}>
          <CountUp
            value={points}
            style={{
              color: '#fff',
              fontSize: 54,
              fontWeight: '700',
              letterSpacing: -2,
            }}
          />
          <Text
            style={{
              color: '#ffffffcc',
              fontSize: 17,
              fontWeight: '600',
              marginBottom: 11,
            }}
          >
            pts
          </Text>
        </View>
        <Text style={{ color: '#ffffffeb', fontSize: 14 }}>
          {affordable > 0
            ? `Ya puedes reclamar ${affordable} premio${affordable > 1 ? 's' : ''}`
            : 'Recicla para alcanzar tu primer premio'}
        </Text>
        {next ? (
          <View style={{ marginTop: 14 }}>
            <Text style={{ color: '#fff', marginBottom: 7, fontSize: 13 }}>
              Te faltan <Text style={{ fontWeight: '700' }}>{(next.pointsCost ?? 0) - points} pts</Text> para «{next.name}»
            </Text>
            <ProgressBar value={points} max={next.pointsCost ?? 1} color="#fff" height={6} />
          </View>
        ) : null}
        <View style={[s.row, { gap: 10, marginTop: 16 }]}>
          {(
            [
              ['scan', 'Reciclar', '/scan', true],
              ['bag-handle', 'Premios', '/tienda', false],
            ] as const
          ).map(([ic, label, href, solid]) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={() => router.push(href)}
              style={({ pressed }) => [
                s.row,
                {
                  flex: 1,
                  justifyContent: 'center',
                  gap: 8,
                  paddingVertical: 12,
                  borderRadius: 14,
                  backgroundColor: solid ? '#fff' : 'rgba(255,255,255,0.18)',
                  borderWidth: 1,
                  borderColor: solid ? '#fff' : 'rgba(255,255,255,0.35)',
                },
                pressed && { transform: [{ scale: 0.97 }] },
              ]}
            >
              <Ionicons name={ic} size={18} color={solid ? colors.primary : '#fff'} />
              <Text
                style={{
                  color: solid ? colors.primary : '#fff',
                  fontWeight: '600',
                  fontSize: 15,
                }}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      </PhotoCard>
      <ErrorText>{error}</ErrorText>

      {/* Botellas de hoy */}
      {status ? (
        <Card
          style={{
            marginTop: 14,
            backgroundColor: colors.yellow,
            borderColor: colors.yellow,
          }}
        >
          <View style={[s.row, { gap: 12, marginBottom: 12 }]}>
            <IconCircle name={status.blocked ? 'lock-closed' : 'water'} color={colors.yellowInk} bg="#ffffff8c" />
            <View style={{ flex: 1 }}>
              <Text style={[s.h2, { color: colors.yellowInk }]}>Botellas de hoy</Text>
              <Text style={{ fontSize: 13, color: colors.yellowInk }}>
                {status.blocked ? 'Se activa mañana a las 00:00' : `+${status.pointsPerBottle} punto${status.pointsPerBottle === 1 ? '' : 's'} por botella`}
              </Text>
            </View>
            <Text
              style={{
                fontSize: 24,
                fontWeight: '700',
                color: colors.yellowInk,
              }}
            >
              {status.todayCount}
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: '600',
                  color: colors.yellowInk,
                }}
              >
                /{status.dailyLimit}
              </Text>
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
                  backgroundColor: i < status.todayCount ? colors.yellowBar : '#00000014',
                }}
              />
            ))}
          </View>
          <Text style={{ marginTop: 12, color: colors.yellowInk }}>
            {status.blocked
              ? 'Llegaste al máximo de hoy. Tu escáner se activará mañana para que sigas sumando puntos.'
              : `Puedes registrar ${status.remaining} botella${status.remaining === 1 ? '' : 's'} más hoy.`}
          </Text>
        </Card>
      ) : null}

      {/* Mi impacto */}
      <SectionTitle>Mi impacto</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Stat icon="leaf" tone="peach" value={bottles} label="botellas recicladas" />
        <Stat icon="earth" tone="blue" value={`${co2(bottles)} kg`} label="CO₂ evitado" />
      </View>
      {ach ? (
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
          <Stat
            icon="flame"
            tone="yellow"
            value={`${ach.streak.current} ${ach.streak.current === 1 ? 'día' : 'días'}`}
            label={ach.streak.recycledToday || ach.streak.current === 0 ? 'racha actual' : 'recicla hoy para no perderla'}
          />
          <Stat icon="ribbon" tone="lilac" value={`${ach.achievements.filter((a) => a.unlocked).length}/${ach.achievements.length}`} label="logros" />
        </View>
      ) : null}

      {ach ? (
        <>
          <SectionTitle>Logros</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 10 }}>
            {ach.achievements.map((a) => (
              <View
                key={a.id}
                accessibilityLabel={`${a.title}: ${a.unlocked ? 'conseguido' : `${a.progress} de ${a.goal}`}`}
                style={[s.card, { width: 120, padding: 12, alignItems: 'center', gap: 6 }, a.unlocked ? { backgroundColor: colors.lilac, borderColor: colors.lilac } : { opacity: 0.75 }]}
              >
                <IconCircle
                  name={(a.unlocked ? a.icon : 'lock-closed') as any}
                  size={44}
                  color={a.unlocked ? colors.lilacInk : colors.muted}
                  bg={a.unlocked ? '#ffffff99' : colors.bg}
                />
                <Text style={[s.bold, { fontSize: 13, textAlign: 'center' }, a.unlocked && { color: colors.lilacInk }]} numberOfLines={2}>
                  {a.title}
                </Text>
                <Text style={[s.muted, { fontSize: 11, textAlign: 'center' }, a.unlocked && { color: colors.lilacInk }]} numberOfLines={2}>
                  {a.unlocked ? a.description : `${a.progress}/${a.goal} · ${a.description}`}
                </Text>
              </View>
            ))}
          </ScrollView>
        </>
      ) : null}

      <SectionTitle>Explorar</SectionTitle>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -18 }}
        contentContainerStyle={{ paddingHorizontal: 18, gap: 12 }}
      >
        {(
          [
            [FOTOS.impresora3d, 'Premios en 3D', 'Figuras con plástico reciclado', '/tienda'],
            [FOTOS.contenedores, 'Puntos verdes', 'Encuentra el más cercano', '/mapa'],
            [FOTOS.botellas, 'Ranking del mes', 'Quién recicla más en la ESPE', '/ranking'],
          ] as const
        ).map(([img, title, sub, href]) => (
          <Pressable
            key={title}
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={() => router.push(href)}
            style={({ pressed }) => [{ width: 220 }, pressed && { transform: [{ scale: 0.97 }] }]}
          >
            <ImageBackground source={img} style={{ height: 150, justifyContent: 'flex-end' }} imageStyle={{ borderRadius: 18 }}>
              <View
                style={{
                  backgroundColor: 'rgba(8,28,18,0.45)',
                  borderBottomLeftRadius: 18,
                  borderBottomRightRadius: 18,
                  padding: 12,
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{title}</Text>
                <Text style={{ color: '#ffffffd9', fontSize: 12 }}>{sub}</Text>
              </View>
            </ImageBackground>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ height: 14 }} />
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

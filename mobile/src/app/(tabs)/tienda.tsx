import { useCallback, useState } from 'react';
import { Image, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api, Product, Redemption, Reward } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { Button, Card, Chip, ErrorText, FOTOS, Ionicons, notify, PhotoCard, ProgressBar, Screen, SectionTitle } from '../../components/ui';

export default function Shop() {
  const { user, setPoints, refresh } = useAuth();
  const { colors, s } = useTheme();
  const { width } = useWindowDimensions();
  const columns = width > 900 ? 4 : width > 600 ? 3 : 2;
  const [prizes, setPrizes] = useState<Product[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [mine, setMine] = useState<Redemption[]>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [p, r, m] = await Promise.all([
        api<Product[]>('/products?prizes=1'),
        api<Reward[]>('/rewards'),
        api<Redemption[]>('/redemptions/mine'),
        refresh(),
      ]);
      setPrizes(p);
      setRewards(r);
      setMine(m);
    } catch (e: any) {
      setError(e.message);
    }
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const points = user?.points ?? 0;
  const categories = [...new Set(prizes.map((p) => p.category))];
  const shown = category ? prizes.filter((p) => p.category === category) : prizes;

  const redeemCoupon = async (r: Reward) => {
    setBusyId(r.id);
    try {
      const res = await api<{ redemption: Redemption; totalPoints: number }>(`/rewards/${r.id}/redeem`, {
        method: 'POST',
      });
      setPoints(res.totalPoints);
      setMine((m) => [res.redemption, ...m]);
      notify('¡Canje exitoso!', `Tu código es ${res.redemption.code}.`);
    } catch (e: any) {
      notify('No se pudo canjear', e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen onRefresh={load} maxWidth={1000} title="Tienda" subtitle="Canjea tus puntos por premios">
      <PhotoCard image={FOTOS.impresora3d} veil={0.5} style={{ marginBottom: 4 }}>
        <View style={[s.row, { gap: 14 }]}>
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 18,
              backgroundColor: '#ffffff26',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="wallet-outline" size={26} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#ffffffcc', fontWeight: '600' }}>Tu saldo</Text>
            <Text
              numberOfLines={1}
              style={{
                color: '#fff',
                fontSize: 30,
                fontWeight: '700',
                letterSpacing: -1,
              }}
            >
              {points} pts
            </Text>
          </View>
          <Button title="Ganar" variant="outline" color="#fff" icon="add" onPress={() => router.push('/scan')} style={{ minWidth: 0 }} />
        </View>
      </PhotoCard>
      <ErrorText>{error}</ErrorText>

      <SectionTitle>Premios impresos en 3D</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Chip label="Todos" selected={!category} onPress={() => setCategory(null)} />
        {categories.map((c) => (
          <Chip key={c} label={c[0].toUpperCase() + c.slice(1)} selected={c === category} onPress={() => setCategory(c)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
        {shown.map((p, i) => {
          const cost = p.pointsCost ?? 0;
          const ok = points >= cost && p.stock > 0;
          return (
            <View key={p.id} style={{ width: `${100 / columns}%`, padding: 6 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/product/${p.id}`)}
                style={({ pressed }) => [s.card, { padding: 0, overflow: 'hidden' }, pressed && { transform: [{ scale: 0.97 }] }]}
              >
                <Image
                  source={{ uri: p.imageUrl }}
                  style={{
                    width: '100%',
                    aspectRatio: 1,
                    backgroundColor: [colors.peach, colors.blue, colors.yellow, colors.lilac][i % 4],
                  }}
                  accessibilityLabel={p.name}
                />
                {ok ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: 8,
                      left: 8,
                      backgroundColor: colors.primary,
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                    }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '600', fontSize: 12 }}>Te alcanza</Text>
                  </View>
                ) : null}
                <View style={{ padding: 10 }}>
                  <Text style={s.bold} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text
                    style={{
                      color: colors.green,
                      fontWeight: '800',
                      marginVertical: 4,
                    }}
                  >
                    {cost} pts
                  </Text>
                  {p.stock <= 0 ? (
                    <Text style={[s.muted, { fontSize: 12 }]}>Agotado</Text>
                  ) : ok ? null : (
                    <>
                      <ProgressBar value={points} max={cost} />
                      <Text style={[s.muted, { fontSize: 11, marginTop: 4 }]}>Te faltan {cost - points}</Text>
                    </>
                  )}
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>

      <SectionTitle>Cupones de descuento</SectionTitle>
      {rewards.map((r) => (
        <Card key={r.id} style={{ marginBottom: 10 }}>
          <Text style={s.bold}>{r.name}</Text>
          <Text style={[s.muted, { marginVertical: 4 }]}>{r.description}</Text>
          <View style={[s.row, { justifyContent: 'space-between', marginTop: 6 }]}>
            <Text style={{ fontWeight: '800', color: colors.green }}>{r.cost} pts</Text>
            <Button
              title={points >= r.cost ? 'Canjear' : `Te faltan ${r.cost - points}`}
              disabled={points < r.cost || r.stock <= 0}
              loading={busyId === r.id}
              onPress={() => redeemCoupon(r)}
              style={{ paddingVertical: 8 }}
            />
          </View>
        </Card>
      ))}

      {mine.length ? <SectionTitle>Mis cupones</SectionTitle> : null}
      {mine.map((m) => (
        <Card key={m.id} style={{ marginBottom: 10, opacity: m.used ? 0.5 : 1 }}>
          <Text
            selectable
            style={[
              s.bold,
              {
                fontFamily: Platform.select({
                  ios: 'Menlo',
                  default: 'monospace',
                }),
                fontSize: 18,
              },
            ]}
          >
            {m.code}
          </Text>
          <Text style={s.muted}>
            {m.reward.name} · {m.used ? 'Usado' : 'Disponible'}
          </Text>
        </Card>
      ))}

      <Button
        title="Comprar figuras personalizadas"
        icon="cart"
        variant="outline"
        onPress={() => router.push('/catalogo')}
        style={{ marginTop: 20 }}
      />
    </Screen>
  );
}

import { useCallback, useMemo, useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api, API_URL, GreenPoint } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { MapFrame } from '../../components/MapFrame';
import { Button, FOTOS, Ionicons } from '../../components/ui';

export default function MapScreen() {
  const { colors, s, dark } = useTheme();
  const { user } = useAuth();
  const staff = user?.role === 'ADMIN' || user?.role === 'OPERATOR';
  const [points, setPoints] = useState<GreenPoint[]>([]);
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<GreenPoint | null>(null);
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  const [dist, setDist] = useState<Record<string, number>>({});

  const total = points.reduce((n, p) => n + (p.bottles ?? 0), 0);
  const topId = useMemo(() => {
    const top = [...points].sort((a, b) => (b.bottles ?? 0) - (a.bottles ?? 0))[0];
    return top && (top.bottles ?? 0) > 0 ? top.id : null;
  }, [points]);
  // Con ubicación, el más cercano va primero
  const ordered = useMemo(
    () => (Object.keys(dist).length ? [...points].sort((a, b) => (dist[a.id] ?? 1e9) - (dist[b.id] ?? 1e9)) : points),
    [points, dist],
  );
  const away = (id: string) => {
    const m = dist[id];
    if (m == null) return null;
    const min = Math.max(1, Math.round(m / 80)); // ~80 m por minuto caminando
    return m < 1000 ? `a ${m} m · ${min} min a pie` : `a ${(m / 1000).toFixed(1)} km`;
  };

  useFocusEffect(
    useCallback(() => {
      api<GreenPoint[]>('/green-points').then(setPoints).catch(() => {});
      // Solo el personal ve la clave de la pantalla QR de cada punto
      if (staff)
        api<GreenPoint[]>('/admin/green-points')
          .then((l) => setKeys(Object.fromEntries(l.filter((p) => p.kioskKey).map((p) => [p.id, p.kioskKey!]))))
          .catch(() => {});
    }, [staff]),
  );

  const open = (p: GreenPoint) => {
    setFocus({ id: p.id });
    setSelected(p);
  };
  const onPoint = useCallback((id: string) => setSelected(points.find((p) => p.id === id) ?? null), [points]);

  const directions = (p: GreenPoint) =>
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}&travelmode=walking`);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingHorizontal: 18, paddingTop: Platform.OS === 'web' ? 26 : 54, paddingBottom: 12 }}>
        <Text style={s.h1} accessibilityRole="header">
          Puntos verdes
        </Text>
        <Text style={s.muted}>
          {total > 0
            ? `${total} ${total === 1 ? 'botella reciclada' : 'botellas recicladas'} en ${points.length} puntos del campus`
            : 'Toca un punto para ver cómo llegar y reciclar ahí'}
        </Text>
        {user?.role === 'ADMIN' ? (
          <Button
            title="Nuevo punto verde"
            icon="add-circle"
            style={{ marginTop: 10, alignSelf: 'flex-start' }}
            onPress={() => router.push('/admin?tab=puntos&nuevo=1')}
          />
        ) : null}
      </View>
      <View style={{ flex: 1, marginHorizontal: 14, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
        <MapFrame uri={`${API_URL}/mapa${dark ? '?theme=dark' : ''}`} onPoint={onPoint} onDistances={setDist} focus={focus} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14, gap: 10 }}
      >
        {ordered.map((p, i) => (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={`Ver ${p.name}`}
            onPress={() => open(p)}
            style={({ pressed }) => [s.card, s.row, { padding: 8, width: 250, gap: 10 }, pressed && { transform: [{ scale: 0.97 }] }]}
          >
            <Image source={FOTOS.contenedores} style={{ width: 58, height: 58, borderRadius: 12 }} accessibilityIgnoresInvertColors />
            <View style={{ flex: 1 }}>
              <Text style={s.bold} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={[s.muted, { fontSize: 12 }]} numberOfLines={1}>
                {away(p.id) ?? p.location}
              </Text>
              <View style={[s.row, { gap: 6, marginTop: 2 }]}>
                <Text style={{ fontSize: 12, color: colors.green, fontWeight: '600' }}>
                  {p.bottles ?? 0} {p.bottles === 1 ? 'botella' : 'botellas'}
                </Text>
                {i === 0 && dist[p.id] != null ? (
                  <Text style={{ fontSize: 11, color: colors.blueInk, backgroundColor: colors.blue, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 }}>
                    Más cerca
                  </Text>
                ) : p.id === topId ? (
                  <Text style={{ fontSize: 11, color: colors.yellowInk, backgroundColor: colors.yellow, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 }}>
                    Más usado
                  </Text>
                ) : null}
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {/* Ficha del punto verde */}
      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={() => setSelected(null)} accessibilityLabel="Cerrar" />
        {selected ? (
          <View
            style={{
              backgroundColor: colors.card,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              padding: 18,
              paddingBottom: 30,
              maxWidth: 680,
              width: '100%',
              alignSelf: 'center',
            }}
          >
            <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 14 }} />
            <Image source={FOTOS.contenedores} style={{ width: '100%', height: 150, borderRadius: 18 }} resizeMode="cover" accessibilityIgnoresInvertColors />
            <Text style={[s.h2, { marginTop: 14 }]}>{selected.name}</Text>
            <View style={[s.row, { gap: 6, marginTop: 4 }]}>
              <Ionicons name="location-outline" size={16} color={colors.muted} />
              <Text style={[s.muted, { flex: 1 }]}>
                {selected.location}
                {away(selected.id) ? ` · ${away(selected.id)}` : ''}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <View style={{ flex: 1, backgroundColor: colors.yellow, borderRadius: 14, padding: 12 }}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: colors.yellowInk }}>{selected.bottles ?? 0}</Text>
                <Text style={{ fontSize: 12, color: colors.yellowInk }}>{selected.bottles === 1 ? 'botella reciclada aquí' : 'botellas recicladas aquí'}</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: colors.blue, borderRadius: 14, padding: 12 }}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: colors.blueInk }}>+1 pt</Text>
                <Text style={{ fontSize: 12, color: colors.blueInk }}>por cada botella</Text>
              </View>
            </View>
            <Text style={[s.muted, { fontSize: 13, marginTop: 12, lineHeight: 19 }]}>
              El QR para ganar puntos está en la pantalla junto al contenedor y cambia cada pocos segundos: así solo suma quien
              realmente deposita su botella.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button
                title="Cómo llegar"
                icon="navigate"
                variant="outline"
                style={{ flex: 1 }}
                disabled={selected.latitude == null}
                onPress={() => directions(selected)}
              />
              <Button
                title="Escanear aquí"
                icon="scan"
                style={{ flex: 1 }}
                onPress={() => {
                  setSelected(null);
                  router.push('/scan');
                }}
              />
            </View>
            {staff && keys[selected.id] ? (
              <Button
                title="Abrir pantalla QR (personal)"
                icon="qr-code"
                variant="ghost"
                style={{ marginTop: 10 }}
                onPress={() => Linking.openURL(`${API_URL}/kiosk/${keys[selected.id]}`)}
              />
            ) : null}
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

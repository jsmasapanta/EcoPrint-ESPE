import { useCallback, useMemo, useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api, API_URL, GreenPoint } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { MapFrame } from '../../components/MapFrame';
import { Button, Chip, FOTOS, Ionicons, notify } from '../../components/ui';

type Filter = 'todos' | 'abiertos' | 'espacio' | 'cerca';
const FILTERS: [Filter, string][] = [
  ['todos', 'Todos'],
  ['abiertos', 'Abiertos ahora'],
  ['espacio', 'Con espacio'],
  ['cerca', 'Más cercanos'],
];
const AMBER = '#b45309';
const AMBER_BG = '#fde9c8';

/** Hora actual de Ecuador como "HH:MM" */
const nowEc = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(11, 16);
/** null si el punto no tiene horario (abierto siempre) */
function openNow(p: GreenPoint, now = nowEc()) {
  if (!p.opensAt || !p.closesAt) return null;
  return p.opensAt <= p.closesAt ? now >= p.opensAt && now < p.closesAt : now >= p.opensAt || now < p.closesAt;
}

export default function MapScreen() {
  const { colors, s, dark } = useTheme();
  const { user } = useAuth();
  const staff = user?.role === 'ADMIN' || user?.role === 'OPERATOR';
  const [points, setPoints] = useState<GreenPoint[]>([]);
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<GreenPoint | null>(null);
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  const [dist, setDist] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<Filter>('todos');
  const [reporting, setReporting] = useState(false);

  const total = points.reduce((n, p) => n + (p.bottles ?? 0), 0);
  // Ganador del mes: el punto con más botellas este mes
  const winnerId = useMemo(() => {
    const top = [...points].sort((a, b) => (b.monthBottles ?? 0) - (a.monthBottles ?? 0))[0];
    return top && (top.monthBottles ?? 0) > 0 ? top.id : null;
  }, [points]);
  const hasDist = Object.keys(dist).length > 0;
  const shown = useMemo(() => {
    let l = hasDist ? [...points].sort((a, b) => (dist[a.id] ?? 1e9) - (dist[b.id] ?? 1e9)) : points;
    if (filter === 'abiertos') l = l.filter((p) => openNow(p) !== false);
    if (filter === 'espacio') l = l.filter((p) => !p.fullSince);
    if (filter === 'cerca' && hasDist) l = l.filter((p) => (dist[p.id] ?? 1e9) <= 500);
    return l;
  }, [points, dist, filter, hasDist]);
  // Aviso cuando el estudiante está junto a un punto
  const nearby = useMemo(() => {
    const id = Object.entries(dist).sort((a, b) => a[1] - b[1])[0];
    return id && id[1] <= 60 ? points.find((p) => p.id === id[0]) : undefined;
  }, [dist, points]);

  const away = (id: string) => {
    const m = dist[id];
    if (m == null) return null;
    const min = Math.max(1, Math.round(m / 80)); // ~80 m por minuto caminando
    return m < 1000 ? `a ${m} m · ${min} min a pie` : `a ${(m / 1000).toFixed(1)} km`;
  };
  const schedule = (p: GreenPoint) => {
    const o = openNow(p);
    if (o === null) return null;
    return o ? `Abierto · cierra ${p.closesAt}` : `Cerrado · abre ${p.opensAt}`;
  };

  const load = useCallback(() => {
    api<GreenPoint[]>('/green-points').then(setPoints).catch(() => {});
    // Solo el personal ve la clave de la pantalla QR de cada punto
    if (staff)
      api<GreenPoint[]>('/admin/green-points')
        .then((l) => setKeys(Object.fromEntries(l.filter((p) => p.kioskKey).map((p) => [p.id, p.kioskKey!]))))
        .catch(() => {});
  }, [staff]);
  useFocusEffect(load);

  const open = (p: GreenPoint) => {
    setFocus({ id: p.id });
    setSelected(p);
  };
  const onPoint = useCallback((id: string) => setSelected(points.find((p) => p.id === id) ?? null), [points]);

  const directions = (p: GreenPoint) =>
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}&travelmode=walking`);

  const reportFull = async (p: GreenPoint) => {
    setReporting(true);
    try {
      const r = await api<{ fullSince: string }>(`/green-points/${p.id}/full`, { method: 'POST' });
      setPoints((l) => l.map((x) => (x.id === p.id ? { ...x, fullSince: r.fullSince } : x)));
      setSelected({ ...p, fullSince: r.fullSince });
      notify('Gracias por avisar', 'El personal vaciará el contenedor pronto. Mientras, usa otro punto verde.');
    } catch (e: any) {
      notify('No se pudo enviar', e.message);
    } finally {
      setReporting(false);
    }
  };

  const tag = (label: string, fg: string, bg: string) => (
    <Text style={{ fontSize: 11, color: fg, backgroundColor: bg, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1, overflow: 'hidden' }}>
      {label}
    </Text>
  );
  const photo = (p: GreenPoint) => (p.photoUrl ? { uri: p.photoUrl } : FOTOS.contenedores);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingHorizontal: 18, paddingTop: Platform.OS === 'web' ? 26 : 54, paddingBottom: 8 }}>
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
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map(([f, label]) => (
            <Chip key={f} label={label} selected={filter === f} onPress={() => setFilter(f)} />
          ))}
        </ScrollView>
        {filter === 'cerca' && !hasDist ? (
          <Text style={[s.muted, { fontSize: 12, marginTop: 6 }]}>Toca “¿Cuál me queda cerca?” en el mapa para usar tu ubicación.</Text>
        ) : null}
      </View>

      {nearby ? (
        <View
          style={[
            s.row,
            { marginHorizontal: 14, marginBottom: 8, padding: 12, gap: 10, borderRadius: 16, backgroundColor: colors.yellow },
          ]}
          accessibilityRole="alert"
        >
          <Ionicons name="location" size={22} color={colors.yellowInk} />
          <Text style={{ flex: 1, color: colors.yellowInk, fontWeight: '600' }}>Estás junto al {nearby.name}. ¿Reciclas una botella?</Text>
          <Button title="Escanear" icon="scan" style={{ paddingVertical: 8 }} onPress={() => router.push('/scan')} />
        </View>
      ) : null}

      <View style={{ flex: 1, marginHorizontal: 14, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
        <MapFrame uri={`${API_URL}/mapa${dark ? '?theme=dark' : ''}`} onPoint={onPoint} onDistances={setDist} focus={focus} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14, gap: 10 }}
      >
        {shown.length === 0 ? (
          <Text style={[s.muted, { paddingVertical: 20 }]}>Ningún punto cumple este filtro. Prueba con “Todos”.</Text>
        ) : null}
        {shown.map((p, i) => (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={`Ver ${p.name}`}
            onPress={() => open(p)}
            style={({ pressed }) => [s.card, s.row, { padding: 8, width: 260, gap: 10 }, pressed && { transform: [{ scale: 0.97 }] }]}
          >
            <Image source={photo(p)} style={{ width: 58, height: 58, borderRadius: 12 }} accessibilityIgnoresInvertColors />
            <View style={{ flex: 1 }}>
              <Text style={s.bold} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={[s.muted, { fontSize: 12 }]} numberOfLines={1}>
                {away(p.id) ?? schedule(p) ?? p.location}
              </Text>
              <View style={[s.row, { gap: 6, marginTop: 2 }]}>
                <Text style={{ fontSize: 12, color: colors.green, fontWeight: '600' }}>
                  {p.bottles ?? 0} {p.bottles === 1 ? 'botella' : 'botellas'}
                </Text>
                {p.fullSince
                  ? tag('Lleno', AMBER, AMBER_BG)
                  : i === 0 && dist[p.id] != null
                    ? tag('Más cerca', colors.blueInk, colors.blue)
                    : p.id === winnerId
                      ? tag('Ganador del mes', colors.yellowInk, colors.yellow)
                      : null}
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {/* Ficha del punto verde */}
      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={() => setSelected(null)} accessibilityLabel="Cerrar" />
        {selected ? (
          <ScrollView
            style={{
              flexGrow: 0,
              maxHeight: '88%',
              backgroundColor: colors.card,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              maxWidth: 680,
              width: '100%',
              alignSelf: 'center',
            }}
            contentContainerStyle={{ padding: 18, paddingBottom: 30 }}
          >
            <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 14 }} />
            <Image source={photo(selected)} style={{ width: '100%', height: 150, borderRadius: 18 }} resizeMode="cover" accessibilityIgnoresInvertColors />
            <View style={[s.row, { gap: 8, marginTop: 14 }]}>
              <Text style={[s.h2, { flexShrink: 1 }]}>{selected.name}</Text>
              {selected.id === winnerId ? tag('Ganador del mes', colors.yellowInk, colors.yellow) : null}
            </View>
            <View style={[s.row, { gap: 6, marginTop: 4 }]}>
              <Ionicons name="location-outline" size={16} color={colors.muted} />
              <Text style={[s.muted, { flex: 1 }]}>
                {selected.location}
                {away(selected.id) ? ` · ${away(selected.id)}` : ''}
              </Text>
            </View>
            {schedule(selected) ? (
              <View style={[s.row, { gap: 6, marginTop: 4 }]}>
                <Ionicons name="time-outline" size={16} color={openNow(selected) ? colors.green : AMBER} />
                <Text style={{ color: openNow(selected) ? colors.green : AMBER, fontWeight: '600' }}>{schedule(selected)}</Text>
              </View>
            ) : null}
            {selected.fullSince ? (
              <View style={[s.row, { gap: 8, marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: AMBER_BG }]}>
                <Ionicons name="warning-outline" size={18} color={AMBER} />
                <Text style={{ flex: 1, color: AMBER }}>Reportaron este contenedor lleno. Mientras lo vacían, usa otro punto verde.</Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <View style={{ flex: 1, backgroundColor: colors.yellow, borderRadius: 14, padding: 12 }}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: colors.yellowInk }}>{selected.bottles ?? 0}</Text>
                <Text style={{ fontSize: 12, color: colors.yellowInk }}>
                  {selected.bottles === 1 ? 'botella reciclada aquí' : 'botellas recicladas aquí'}
                </Text>
              </View>
              <View style={{ flex: 1, backgroundColor: colors.blue, borderRadius: 14, padding: 12 }}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: colors.blueInk }}>{selected.monthBottles ?? 0}</Text>
                <Text style={{ fontSize: 12, color: colors.blueInk }}>este mes</Text>
              </View>
            </View>
            <Text style={[s.muted, { fontSize: 13, marginTop: 12, lineHeight: 19 }]}>
              Cada botella suma 1 punto. El QR está en la pantalla junto al contenedor y cambia cada pocos segundos: así solo suma quien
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
            {!selected.fullSince ? (
              <Button
                title={reporting ? 'Enviando…' : 'Avisar que está lleno'}
                icon="warning-outline"
                variant="ghost"
                disabled={reporting}
                style={{ marginTop: 10 }}
                onPress={() => reportFull(selected)}
              />
            ) : null}
            {staff && keys[selected.id] ? (
              <Button
                title="Abrir pantalla QR (personal)"
                icon="qr-code"
                variant="ghost"
                style={{ marginTop: 4 }}
                onPress={() => Linking.openURL(`${API_URL}/kiosk/${keys[selected.id]}`)}
              />
            ) : null}
          </ScrollView>
        ) : null}
      </Modal>
    </View>
  );
}

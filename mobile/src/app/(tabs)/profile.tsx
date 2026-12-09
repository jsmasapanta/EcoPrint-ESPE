import { useCallback, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api, Order, RecyclingRecord, User } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ThemeMode, useTheme } from '../../lib/theme';
import { pickPhoto } from '../../lib/photo';
import { Avatar, Button, Card, Chip, ErrorText, FOTOS, Ionicons, notify, Screen, SectionTitle, Stat } from '../../components/ui';

const STATUS: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  EN_IMPRESION: 'En impresión',
  LISTO: 'Listo para retirar',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};
const ROLE: Record<string, string> = {
  USER: 'Estudiante',
  OPERATOR: 'Operador',
  ADMIN: 'Administrador',
};
const date = (iso: string) =>
  new Date(iso).toLocaleDateString('es-EC', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

export default function Profile() {
  const { user, logout, setUser } = useAuth();
  const { colors, s, mode, setMode } = useTheme();
  const [orders, setOrders] = useState<Order[]>([]);
  const [history, setHistory] = useState<RecyclingRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const [o, h] = await Promise.all([api<Order[]>('/orders/mine'), api<RecyclingRecord[]>('/recycling/history')]);
      setOrders(o);
      setHistory(h);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const changePhoto = async () => {
    try {
      const photo = await pickPhoto();
      if (!photo) return;
      setUploading(true);
      setUser(await api<User>('/auth/me', { method: 'PATCH', body: { photo } }));
    } catch (e: any) {
      notify('No se pudo cambiar la foto', e.message);
    } finally {
      setUploading(false);
    }
  };

  if (!user) return null;

  return (
    <Screen onRefresh={load} title="Mi perfil">
      <Card style={{ alignItems: 'center', paddingTop: 0, overflow: 'hidden' }}>
        <Image
          source={FOTOS.cordillera}
          style={{ height: 110, alignSelf: 'stretch', marginHorizontal: -18 }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
        <Pressable style={{ marginTop: -55 }} accessibilityRole="button" accessibilityLabel="Cambiar foto de perfil" onPress={changePhoto}>
          <Avatar name={user.name} photo={user.photo} size={110} />
          <View
            style={{
              position: 'absolute',
              right: 0,
              bottom: 0,
              backgroundColor: colors.primary,
              borderRadius: 16,
              padding: 7,
              borderWidth: 3,
              borderColor: colors.card,
            }}
          >
            <Ionicons name={uploading ? 'hourglass' : 'camera'} size={16} color="#fff" />
          </View>
        </Pressable>
        <Text style={[s.h2, { marginTop: 12, textAlign: 'center' }]}>{user.name}</Text>
        <Text style={s.muted}>{user.email}</Text>
        <View
          style={{
            backgroundColor: colors.soft,
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 4,
            marginTop: 8,
          }}
        >
          <Text style={{ color: colors.green, fontWeight: '700' }}>{ROLE[user.role]}</Text>
        </View>
        <View
          style={{
            flexDirection: 'row',
            marginTop: 16,
            gap: 10,
            alignSelf: 'stretch',
          }}
        >
          <Stat icon="star" tone="yellow" label="Puntos" value={user.points} />
          <Stat icon="leaf" tone="peach" label="Botellas" value={history.length} />
          <Stat icon="cube" tone="lilac" label="Pedidos" value={orders.length} />
        </View>
      </Card>
      <ErrorText>{error}</ErrorText>

      <SectionTitle
        right={<Button title="Editar" variant="outline" onPress={() => router.push('/editar-perfil')} style={{ paddingVertical: 6 }} />}
      >
        Mis datos
      </SectionTitle>
      <Card>
        <Row label="Cédula" value={user.cedula} />
        <Row label="Celular" value={user.phone} />
        <Row label="Correo alternativo" value={user.altEmail} />
        <Row label="Carrera" value={user.career} />
        <Row label="Nivel" value={user.level ? `${user.level}.º nivel` : null} />
        <Row label="Miembro desde" value={date(user.createdAt)} />
      </Card>

      <SectionTitle>Apariencia</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {(
          [
            ['system', 'Automático'],
            ['light', 'Claro'],
            ['dark', 'Oscuro'],
          ] as [ThemeMode, string][]
        ).map(([m, label]) => (
          <Chip key={m} label={label} selected={mode === m} onPress={() => setMode(m)} />
        ))}
      </View>

      <SectionTitle>Mis pedidos y premios</SectionTitle>
      {orders.length === 0 ? <Text style={s.muted}>Aún no tienes pedidos. ¡Reclama tu primer premio en la Tienda!</Text> : null}
      {orders.map((o) => (
        <Card key={o.id} style={{ marginBottom: 10 }}>
          <Text style={s.bold}>
            {o.product.name} · {o.color} · {o.size}
          </Text>
          <Text style={s.muted}>
            {STATUS[o.status] ?? o.status} · {o.pointsSpent > 0 ? `${o.pointsSpent} pts` : `$${o.total.toFixed(2)}`} · {date(o.createdAt)}
          </Text>
        </Card>
      ))}

      <SectionTitle>Mi reciclaje</SectionTitle>
      {history.length === 0 ? <Text style={s.muted}>Todavía no registras botellas.</Text> : null}
      {history.slice(0, 10).map((h) => (
        <Card key={h.id} style={{ marginBottom: 8 }}>
          <Text style={s.bold}>
            +{h.points} pts · {h.greenPoint.name}
          </Text>
          <Text style={s.muted}>{date(h.createdAt)}</Text>
        </Card>
      ))}

      <Button variant="danger" icon="log-out-outline" title="Cerrar sesión" onPress={logout} style={{ marginTop: 24 }} />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  const { s, colors } = useTheme();
  return (
    <View
      style={[
        s.row,
        {
          justifyContent: 'space-between',
          paddingVertical: 8,
          borderBottomWidth: 1,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={s.muted}>{label}</Text>
      <Text style={[s.text, { fontWeight: '600', flexShrink: 1, textAlign: 'right' }]}>{value || '—'}</Text>
    </View>
  );
}

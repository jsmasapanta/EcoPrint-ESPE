import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { api, API_URL, GreenPoint, Order, Product, Role } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { pickPhoto } from '../lib/photo';
import {
  Button,
  Card,
  Chip,
  ChipSelect,
  ErrorText,
  Input,
  Loading,
  notify,
  ProgressBar,
  Screen,
  SectionTitle,
  Stat,
} from '../components/ui';

type Tab = 'resumen' | 'pedidos' | 'usuarios' | 'productos' | 'puntos' | 'cupon';
const TABS: [Tab, string, Role[]][] = [
  ['resumen', 'Resumen', ['ADMIN']],
  ['pedidos', 'Pedidos', ['ADMIN', 'OPERATOR']],
  ['usuarios', 'Estudiantes', ['ADMIN']],
  ['productos', 'Productos', ['ADMIN']],
  ['puntos', 'Puntos verdes', ['ADMIN']],
  ['cupon', 'Validar cupón', ['ADMIN', 'OPERATOR']],
];

export default function Admin() {
  const { user, loading } = useAuth();
  const allowed = TABS.filter(([, , roles]) => user && roles.includes(user.role));
  // ?tab=puntos&nuevo=1 llega desde el botón del mapa
  const params = useLocalSearchParams<{ tab?: string; nuevo?: string }>();
  const [picked, setTab] = useState<Tab | null>(null);
  if (loading) return <Loading />;
  if (!user || allowed.length === 0) return <Redirect href="/" />;
  const tab = picked ?? allowed.find(([t]) => t === params.tab)?.[0] ?? allowed[0][0]; // la sesión puede cargar después del primer render

  return (
    <Screen maxWidth={1000}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
        {allowed.map(([t, label]) => (
          <Chip key={t} label={label} selected={t === tab} onPress={() => setTab(t)} />
        ))}
      </View>
      {tab === 'resumen' && <Summary />}
      {tab === 'pedidos' && <Orders />}
      {tab === 'usuarios' && <Users />}
      {tab === 'productos' && <Products />}
      {tab === 'puntos' && <Points startNew={params.nuevo === '1'} />}
      {tab === 'cupon' && <Coupon />}
    </Screen>
  );
}

// ---------- Resumen ----------
function Summary() {
  const { colors, s } = useTheme();
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api('/admin/stats')
      .then(setD)
      .catch((e) => setError(e.message));
  }, []);
  if (!d) return <ErrorText>{error}</ErrorText>;
  const maxDay = Math.max(1, ...d.daily.map((x: any) => x.bottles));
  const maxPoint = Math.max(1, ...d.bottlesByGreenPoint.map((x: any) => x.bottles));
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Stat icon="school" value={d.users} label="estudiantes" />
        <Stat icon="water" value={d.bottles} label="botellas" />
        <Stat icon="scale" value={`${d.kgPet} kg`} label="plástico recolectado" />
        <Stat icon="earth" value={`${d.kgCo2} kg`} label="CO₂ evitado" />
        <Stat icon="star" value={d.pointsGiven} label="puntos entregados" />
        <Stat icon="cube" value={d.pendingOrders} label="pedidos por atender" />
        <Stat icon="cash" value={`$${Number(d.revenue).toFixed(2)}`} label="ventas" />
        <Stat icon="ticket" value={d.redemptions} label="cupones canjeados" />
      </View>
      <SectionTitle>Botellas por día (14 días)</SectionTitle>
      <Card>
        {d.daily.length === 0 ? <Text style={s.muted}>Sin registros todavía.</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: 4 }}>
          {d.daily.map((x: any) => (
            <View key={x.day} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={[s.muted, { fontSize: 10 }]}>{x.bottles}</Text>
              <View
                style={{ width: '80%', maxWidth: 36, height: (x.bottles / maxDay) * 100, backgroundColor: colors.green, borderRadius: 4 }}
              />
              <Text style={[s.muted, { fontSize: 9 }]}>{x.day.slice(8)}</Text>
            </View>
          ))}
        </View>
      </Card>
      <SectionTitle>Botellas por punto verde</SectionTitle>
      <Card>
        {d.bottlesByGreenPoint.map((b: any) => (
          <View key={b.greenPoint} style={{ marginBottom: 10 }}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={s.text}>{b.greenPoint}</Text>
              <Text style={s.bold}>{b.bottles}</Text>
            </View>
            <ProgressBar value={b.bottles} max={maxPoint} color={colors.teal} />
          </View>
        ))}
      </Card>
    </>
  );
}

// ---------- Pedidos ----------
const STATUSES = ['PENDIENTE', 'EN_IMPRESION', 'LISTO', 'ENTREGADO', 'CANCELADO'];
const LABEL: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  EN_IMPRESION: 'Imprimiendo',
  LISTO: 'Listo',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};
function Orders() {
  const { s, colors } = useTheme();
  const [orders, setOrders] = useState<(Order & { user: { name: string; email: string } })[]>([]);
  const [filter, setFilter] = useState<string>('activos');
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(
    () =>
      api<any[]>('/orders')
        .then(setOrders)
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);
  const set = async (id: string, status: string) => {
    try {
      await api(`/orders/${id}/status`, { method: 'PATCH', body: { status } });
      load();
    } catch (e: any) {
      notify('Error', e.message);
    }
  };
  const shown = orders.filter((o) =>
    filter === 'activos' ? ['PENDIENTE', 'EN_IMPRESION', 'LISTO'].includes(o.status) : filter === 'todos' || o.status === filter,
  );
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['activos', 'todos', ...STATUSES].map((f) => (
          <Chip key={f} label={LABEL[f] ?? f[0].toUpperCase() + f.slice(1)} selected={f === filter} onPress={() => setFilter(f)} />
        ))}
      </View>
      <ErrorText>{error}</ErrorText>
      {shown.length === 0 ? <Text style={s.muted}>No hay pedidos en este filtro.</Text> : null}
      {shown.map((o) => (
        <Card key={o.id} style={{ marginBottom: 10 }}>
          <Text style={s.bold}>
            {o.product.name} · {o.color} · {o.size}
          </Text>
          <Text style={s.muted}>
            {o.user.name} · {o.user.email}
          </Text>
          <Text style={[s.muted, { marginBottom: 8 }]}>
            {o.pointsSpent > 0 ? `Premio (${o.pointsSpent} pts)` : `$${o.total.toFixed(2)}`} ·{' '}
            {new Date(o.createdAt).toLocaleDateString('es-EC')}
            {o.notes ? ` · “${o.notes}”` : ''}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {STATUSES.map((st) => (
              <Chip key={st} label={LABEL[st]} selected={o.status === st} onPress={() => o.status !== st && set(o.id, st)} />
            ))}
          </View>
          {o.status === 'CANCELADO' ? null : (
            <Text style={{ color: colors.muted, fontSize: 11 }}>Al cambiar el estado, el estudiante recibe un aviso.</Text>
          )}
        </Card>
      ))}
    </>
  );
}

// ---------- Estudiantes ----------
function Users() {
  const { s, colors } = useTheme();
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(
    () =>
      api<any[]>(`/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`)
        .then(setUsers)
        .catch((e) => setError(e.message)),
    [q],
  );
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);
  const setRole = async (id: string, role: Role) => {
    try {
      await api(`/admin/users/${id}/role`, { method: 'PATCH', body: { role } });
      load();
    } catch (e: any) {
      notify('Error', e.message);
    }
  };
  const unlock = async (id: string) => {
    await api(`/admin/users/${id}/unlock`, { method: 'PATCH' }).catch(() => {});
    load();
  };
  return (
    <>
      <Input value={q} onChangeText={setQ} placeholder="Buscar por nombre, correo o carrera…" />
      <ErrorText>{error}</ErrorText>
      <Text style={[s.muted, { marginBottom: 8 }]}>
        {users.length} cuentas · la cédula y el celular se muestran enmascarados para proteger los datos.
      </Text>
      {users.map((u) => (
        <Card key={u.id} style={{ marginBottom: 10 }}>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={[s.bold, { flex: 1 }]}>{u.name}</Text>
            <Text style={{ color: colors.green, fontWeight: '800' }}>{u.points} pts</Text>
          </View>
          <Text style={s.muted}>
            {u.email} {u.emailVerified ? 'verificado' : 'sin verificar'} {u.locked ? '· bloqueado' : ''}
          </Text>
          <Text style={s.muted}>
            CI {u.cedula ?? '—'} · {u.phone ?? '—'} · {u.career ?? '—'} · {u.level ? `${u.level}.º nivel` : '—'}
          </Text>
          <Text style={[s.muted, { marginBottom: 6 }]}>
            {u.bottles} botellas · {u.orders} pedidos
          </Text>
          {u.id !== me?.id ? (
            <ChipSelect<Role>
              options={['USER', 'OPERATOR', 'ADMIN']}
              value={u.role}
              onChange={(r) => r !== u.role && setRole(u.id, r)}
              format={(r) => ({ USER: 'Estudiante', OPERATOR: 'Operador', ADMIN: 'Admin' })[r]}
            />
          ) : (
            <Text style={s.muted}>(tu cuenta)</Text>
          )}
          {u.locked ? <Button title="Desbloquear" variant="outline" onPress={() => unlock(u.id)} /> : null}
        </Card>
      ))}
    </>
  );
}

// ---------- Productos ----------
const EMPTY = {
  id: '',
  name: '',
  description: '',
  category: 'animales',
  imageUrl: '',
  dimensions: '',
  price: '',
  pointsCost: '',
  stock: '20',
  colors: 'Verde, Turquesa, Blanco, Negro',
  sizes: 'S, M, L',
  active: true,
};
function Products() {
  const { s, colors } = useTheme();
  const [list, setList] = useState<Product[]>([]);
  const [f, setF] = useState<typeof EMPTY | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(
    () =>
      api<Product[]>('/products/admin/all')
        .then(setList)
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  const edit = (p?: Product) =>
    setF(
      p
        ? {
            id: p.id,
            name: p.name,
            description: p.description,
            category: p.category,
            imageUrl: p.imageUrl,
            dimensions: p.dimensions,
            price: String(p.price),
            pointsCost: p.pointsCost ? String(p.pointsCost) : '',
            stock: String(p.stock),
            colors: p.colors.join(', '),
            sizes: p.sizes.join(', '),
            active: p.active ?? true,
          }
        : { ...EMPTY },
    );

  const save = async () => {
    if (!f) return;
    setError(null);
    setBusy(true);
    const split = (v: string) =>
      v
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    const body = {
      name: f.name.trim(),
      description: f.description.trim(),
      category: f.category.trim().toLowerCase(),
      imageUrl: f.imageUrl,
      dimensions: f.dimensions.trim(),
      price: Number(f.price.replace(',', '.')),
      ...(f.pointsCost ? { pointsCost: Number(f.pointsCost) } : {}),
      stock: Number(f.stock),
      colors: split(f.colors),
      sizes: split(f.sizes),
      active: f.active,
    };
    try {
      await api(f.id ? `/products/${f.id}` : '/products', { method: f.id ? 'PATCH' : 'POST', body });
      setF(null);
      load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (f) {
    const set = (k: keyof typeof EMPTY) => (v: any) => setF({ ...f, [k]: v });
    return (
      <Card>
        <Text style={[s.h2, { marginBottom: 12 }]}>{f.id ? 'Editar producto' : 'Nuevo producto'}</Text>
        {f.imageUrl ? <Image source={{ uri: f.imageUrl }} style={{ width: 160, height: 160, borderRadius: 12, marginBottom: 8 }} /> : null}
        <Button
          title="Subir foto"
          variant="outline"
          onPress={async () => {
            try {
              const photo = await pickPhoto(720);
              if (photo) set('imageUrl')(photo);
            } catch (e: any) {
              notify('Error', e.message);
            }
          }}
          style={{ marginBottom: 12 }}
        />
        <Input label="Nombre" value={f.name} onChangeText={set('name')} />
        <Input label="Descripción" value={f.description} onChangeText={set('description')} multiline />
        <Input
          label="Categoría"
          value={f.category}
          onChangeText={set('category')}
          hint="animales, armables, accesorios, decoracion, personajes…"
        />
        <Input label="Medidas" value={f.dimensions} onChangeText={set('dimensions')} placeholder="8 x 5 x 6 cm" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Input label="Precio $" value={f.price} onChangeText={set('price')} keyboardType="decimal-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Input
              label="Puntos (premio)"
              value={f.pointsCost}
              onChangeText={set('pointsCost')}
              keyboardType="number-pad"
              hint="Vacío = solo venta"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Stock" value={f.stock} onChangeText={set('stock')} keyboardType="number-pad" />
          </View>
        </View>
        <Input label="Colores (separados por coma)" value={f.colors} onChangeText={set('colors')} />
        <Input label="Tamaños (separados por coma)" value={f.sizes} onChangeText={set('sizes')} />
        <ChipSelect
          label="Visible en la tienda"
          options={['Sí', 'No']}
          value={f.active ? 'Sí' : 'No'}
          onChange={(v) => set('active')(v === 'Sí')}
        />
        <ErrorText>{error}</ErrorText>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Cancelar" variant="outline" onPress={() => setF(null)} style={{ flex: 1 }} />
          <Button title="Guardar" onPress={save} loading={busy} style={{ flex: 1 }} />
        </View>
      </Card>
    );
  }

  return (
    <>
      <Button title="Nuevo producto" onPress={() => edit()} style={{ marginBottom: 12 }} />
      <ErrorText>{error}</ErrorText>
      {list.map((p) => (
        <Pressable key={p.id} onPress={() => edit(p)}>
          <Card style={{ marginBottom: 10, flexDirection: 'row', gap: 12, alignItems: 'center', opacity: p.active ? 1 : 0.5 }}>
            <Image source={{ uri: p.imageUrl }} style={{ width: 56, height: 56, borderRadius: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={s.bold}>{p.name}</Text>
              <Text style={s.muted}>
                ${p.price.toFixed(2)} · {p.pointsCost ? `${p.pointsCost} pts` : 'solo venta'} · stock {p.stock}
                {p.active ? '' : ' · oculto'}
              </Text>
            </View>
            <Text style={{ color: colors.green }}>Editar ›</Text>
          </Card>
        </Pressable>
      ))}
    </>
  );
}

// ---------- Puntos verdes ----------
function Points({ startNew = false }: { startNew?: boolean }) {
  const { s } = useTheme();
  const [list, setList] = useState<GreenPoint[]>([]);
  const [edit, setEdit] = useState<{ id?: string; name: string; location: string; lat: string; lng: string; photo: string; opens: string; closes: string } | null>(
    startNew ? { name: '', location: '', lat: '', lng: '', photo: '', opens: '', closes: '' } : null,
  );
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(
    () =>
      api<GreenPoint[]>('/admin/green-points')
        .then(setList)
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!edit) return;
    setError(null);
    const body = {
      name: edit.name,
      location: edit.location,
      ...(edit.lat ? { latitude: Number(edit.lat) } : {}),
      ...(edit.lng ? { longitude: Number(edit.lng) } : {}),
      // vacío = sin foto / sin horario
      photoUrl: edit.photo || null,
      opensAt: edit.opens || null,
      closesAt: edit.closes || null,
    };
    try {
      await api(edit.id ? `/admin/green-points/${edit.id}` : '/admin/green-points', {
        method: edit.id ? 'PATCH' : 'POST',
        body,
      });
      setEdit(null);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };
  const toggle = async (p: GreenPoint) => {
    await api(`/admin/green-points/${p.id}`, { method: 'PATCH', body: { active: !p.active } }).catch(() => {});
    load();
  };

  if (edit) {
    return (
      <Card>
        <Text style={[s.h2, { marginBottom: 12 }]}>{edit.id ? 'Editar punto verde' : 'Nuevo punto verde'}</Text>
        <Input label="Nombre" value={edit.name} onChangeText={(v) => setEdit({ ...edit, name: v })} />
        <Input label="Ubicación" value={edit.location} onChangeText={(v) => setEdit({ ...edit, location: v })} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Input label="Latitud" value={edit.lat} onChangeText={(v) => setEdit({ ...edit, lat: v })} placeholder="-0.3127" />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Longitud" value={edit.lng} onChangeText={(v) => setEdit({ ...edit, lng: v })} placeholder="-78.4452" />
          </View>
        </View>
        <Text style={[s.muted, { marginBottom: 10, fontSize: 12 }]}>
          Tip: en Google Maps mantén presionado el lugar y copia las coordenadas.
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Input label="Abre (HH:MM)" value={edit.opens} onChangeText={(v) => setEdit({ ...edit, opens: v })} placeholder="07:00" />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Cierra (HH:MM)" value={edit.closes} onChangeText={(v) => setEdit({ ...edit, closes: v })} placeholder="20:00" />
          </View>
        </View>
        {edit.photo ? (
          <Image source={{ uri: edit.photo }} style={{ width: '100%', height: 140, borderRadius: 14, marginBottom: 8 }} accessibilityLabel="Foto del punto" />
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          <Button
            title={edit.photo ? 'Cambiar foto' : 'Subir foto del punto'}
            variant="outline"
            style={{ flex: 1 }}
            onPress={async () => {
              try {
                const photo = await pickPhoto(720);
                if (photo) setEdit({ ...edit, photo });
              } catch (e: any) {
                setError(e.message);
              }
            }}
          />
          {edit.photo ? <Button title="Quitar foto" variant="ghost" onPress={() => setEdit({ ...edit, photo: '' })} /> : null}
        </View>
        <ErrorText>{error}</ErrorText>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Cancelar" variant="outline" onPress={() => setEdit(null)} style={{ flex: 1 }} />
          <Button title="Guardar" onPress={save} style={{ flex: 1 }} />
        </View>
      </Card>
    );
  }

  return (
    <>
      <Button
        title="Nuevo punto verde"
        onPress={() => setEdit({ name: '', location: '', lat: '', lng: '', photo: '', opens: '', closes: '' })}
        style={{ marginBottom: 12 }}
      />
      <ErrorText>{error}</ErrorText>
      {list.map((p) => (
        <Card key={p.id} style={{ marginBottom: 10, opacity: p.active ? 1 : 0.55 }}>
          <Text style={s.bold}>{p.name}</Text>
          <Text style={s.muted}>{p.location}</Text>
          <Text style={[s.muted, { fontSize: 12, marginBottom: 8 }]}>
            {p.latitude ?? '—'}, {p.longitude ?? '—'}
          </Text>
          {p.fullSince ? (
            <Text style={{ color: '#b45309', fontWeight: '600', marginBottom: 8 }}>
              Reportado lleno el {new Date(p.fullSince).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button
              title="Abrir pantalla QR"
              onPress={() => Linking.openURL(`${API_URL}/kiosk/${p.kioskKey}`)}
              style={{ paddingVertical: 8 }}
            />
            <Button
              title="Editar"
              variant="outline"
              onPress={() =>
                setEdit({
                  id: p.id,
                  name: p.name,
                  location: p.location,
                  lat: String(p.latitude ?? ''),
                  lng: String(p.longitude ?? ''),
                  photo: p.photoUrl ?? '',
                  opens: p.opensAt ?? '',
                  closes: p.closesAt ?? '',
                })
              }
              style={{ paddingVertical: 8 }}
            />
            {p.fullSince ? (
              <Button
                title="Marcar vacío"
                onPress={async () => {
                  await api(`/admin/green-points/${p.id}`, { method: 'PATCH', body: { full: false } }).catch(() => {});
                  load();
                }}
                style={{ paddingVertical: 8 }}
              />
            ) : null}
            <Button
              title={p.active ? 'Desactivar' : 'Activar'}
              variant="outline"
              onPress={() => toggle(p)}
              style={{ paddingVertical: 8 }}
            />
          </View>
        </Card>
      ))}
    </>
  );
}

// ---------- Validar cupón ----------
function Coupon() {
  const { s, colors } = useTheme();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const use = async () => {
    setMsg(null);
    setError(null);
    try {
      await api(`/admin/redemptions/${encodeURIComponent(code.trim())}/use`, { method: 'POST' });
      setMsg(`Cupón ${code.trim().toUpperCase()} marcado como usado`);
      setCode('');
    } catch (e: any) {
      setError(e.message);
    }
  };
  return (
    <Card>
      <Text style={[s.h2, { marginBottom: 8 }]}>Validar cupón del estudiante</Text>
      <Text style={[s.muted, { marginBottom: 12 }]}>Escribe el código que muestra el estudiante al retirar su beneficio.</Text>
      <Input value={code} onChangeText={setCode} placeholder="ECO-XXXXXXXX" autoCapitalize="characters" onSubmitEditing={use} />
      {msg ? <Text style={{ color: colors.green, marginBottom: 8 }}>{msg}</Text> : null}
      <ErrorText>{error}</ErrorText>
      <Button title="Marcar como usado" onPress={use} disabled={!code.trim()} />
    </Card>
  );
}

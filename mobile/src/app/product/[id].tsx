import { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api, Product } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { Button, Card, Chip, ErrorText, Input, Loading, notify, ProgressBar, Screen } from '../../components/ui';

// Debe coincidir con SIZE_FACTOR del backend (el backend recalcula el precio real)
const SIZE_FACTOR: Record<string, number> = { S: 0.8, M: 1, L: 1.5, XL: 2 };
const SWATCH: Record<string, string> = { Verde: '#1f8a4c', Turquesa: '#14b8a6', Blanco: '#f5f5f5', Negro: '#222' };

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, setPoints } = useAuth();
  const { colors, s } = useTheme();
  const [p, setP] = useState<Product | null>(null);
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [notes, setNotes] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'redeem' | 'buy' | null>(null);

  useEffect(() => {
    api<Product>(`/products/${id}`)
      .then((prod) => {
        setP(prod);
        setColor(prod.colors[0]);
        setSize(prod.sizes.includes('M') ? 'M' : prod.sizes[0]);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (!p) return error ? <ErrorText>{error}</ErrorText> : <Loading />;

  const price = Math.round(p.price * (SIZE_FACTOR[size] ?? 1) * 100) / 100;
  const points = user?.points ?? 0;
  const cost = p.pointsCost;

  const done = (title: string, msg: string) => {
    notify(title, msg);
    router.replace('/profile');
  };

  const redeem = async () => {
    setBusy('redeem');
    setError(null);
    try {
      const r = await api<{ totalPoints: number }>(`/orders/redeem/${p.id}`, {
        body: { color, size, notes: notes || undefined },
      });
      setPoints(r.totalPoints);
      done('¡Premio reclamado! ', `Vamos a imprimir tu "${p.name}". Te avisaremos cuando esté listo para retirar.`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const buy = async () => {
    setBusy('buy');
    setError(null);
    try {
      const o = await api<{ total: number }>('/orders', {
        body: { productId: p.id, color, size, notes: notes || undefined, discountCode: code || undefined },
      });
      done('¡Pedido enviado!', `Total: $${o.total.toFixed(2)}. Pagas al retirar (transferencia o Deuna).`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen maxWidth={640}>
      <View style={{ borderRadius: 20, overflow: 'hidden', borderWidth: 6, borderColor: SWATCH[color] ?? colors.border, marginBottom: 16 }}>
        <Image source={{ uri: p.imageUrl }} style={{ width: '100%', aspectRatio: 1 }} accessibilityLabel={p.name} />
      </View>
      <Text style={s.h1}>{p.name}</Text>
      <Text style={[s.muted, { marginVertical: 6 }]}>{p.description}</Text>
      <Text style={s.muted}>Medidas (tamaño M): {p.dimensions}</Text>

      <Card style={{ marginTop: 16 }}>
        <Text style={[s.h2, { marginBottom: 8 }]}>Color</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {p.colors.map((c) => (
            <Chip key={c} label={c} selected={c === color} onPress={() => setColor(c)} />
          ))}
        </View>
        <Text style={[s.h2, { marginVertical: 8 }]}>Tamaño</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {p.sizes.map((z) => (
            <Chip key={z} label={z} selected={z === size} onPress={() => setSize(z)} />
          ))}
        </View>
        <Input label="Detalles (opcional)" value={notes} onChangeText={setNotes} placeholder="Ej. grabar mi nombre en la base" multiline />
      </Card>

      {cost ? (
        <Card style={{ marginTop: 16, borderColor: colors.green, borderWidth: 2 }}>
          <Text style={s.h2}>Reclamar con puntos</Text>
          <Text style={{ fontSize: 26, fontWeight: '900', color: colors.green, marginVertical: 6 }}>{cost} pts</Text>
          {points < cost ? (
            <>
              <ProgressBar value={points} max={cost} />
              <Text style={[s.muted, { marginVertical: 6 }]}>
                Tienes {points} pts. Te faltan {cost - points} (≈ {Math.ceil((cost - points) / 10)} botellas).
              </Text>
            </>
          ) : (
            <Text style={[s.muted, { marginBottom: 8 }]}>
              Te quedarán {points - cost} pts. Quedan {p.stock} disponibles.
            </Text>
          )}
          <Button
            title={p.stock <= 0 ? 'Agotado' : points >= cost ? 'Reclamar premio' : 'Aún no te alcanza'}
            disabled={points < cost || p.stock <= 0}
            loading={busy === 'redeem'}
            onPress={redeem}
          />
        </Card>
      ) : null}

      <Card style={{ marginTop: 16 }}>
        <Text style={s.h2}>Comprar</Text>
        <Input
          label="Código de descuento (opcional)"
          value={code}
          onChangeText={setCode}
          placeholder="ECO-XXXXXXXX"
          autoCapitalize="characters"
        />
        <Text style={{ fontSize: 22, fontWeight: '800', color: colors.green, marginBottom: 12 }}>
          ${price.toFixed(2)}
          {code ? <Text style={[s.muted, { fontSize: 13 }]}> (antes del descuento)</Text> : null}
        </Text>
        <Button title="Pedir a medida" variant="outline" onPress={buy} loading={busy === 'buy'} />
      </Card>
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}

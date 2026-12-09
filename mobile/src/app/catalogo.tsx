import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { api, Product } from '../lib/api';
import { Chip, ErrorText, Input, Loading } from '../components/ui';
import { useTheme } from '../lib/theme';

export default function Catalog() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { width } = useWindowDimensions();
  const { colors, s } = useTheme();
  const columns = width > 700 ? 3 : 2;

  const load = useCallback(async () => {
    try {
      setError(null);
      const params = new URLSearchParams();
      if (category) params.set('category', category);
      if (q.trim()) params.set('q', q.trim());
      const [p, c] = await Promise.all([
        api<Product[]>(`/products?${params}`),
        api<string[]>('/products/categories'),
      ]);
      setProducts(p);
      setCategories(c);
    } catch (e: any) {
      setError(e.message);
      setProducts((prev) => prev ?? []);
    }
  }, [category, q]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  if (!products) return <Loading />;

  return (
    <FlatList
      key={columns}
      data={products}
      numColumns={columns}
      keyExtractor={(p) => p.id}
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 12, maxWidth: 1000, width: '100%', alignSelf: 'center' }}
      columnWrapperStyle={{ gap: 12 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
      ListHeaderComponent={
        <View style={{ marginBottom: 4 }}>
          <Input value={q} onChangeText={setQ} placeholder="Buscar figuras…" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Chip label="Todas" selected={!category} onPress={() => setCategory(null)} />
            {categories.map((c) => (
              <Chip
                key={c}
                label={c[0].toUpperCase() + c.slice(1)}
                selected={category === c}
                onPress={() => setCategory(c)}
              />
            ))}
          </ScrollView>
          <ErrorText>{error}</ErrorText>
        </View>
      }
      ListEmptyComponent={<Text style={[s.muted, { textAlign: 'center', marginTop: 32 }]}>No hay figuras</Text>}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => router.push(`/product/${item.id}`)}
          style={({ pressed }) => [
            s.card,
            { flex: 1 / columns, padding: 0, marginBottom: 12, overflow: 'hidden' },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Image source={{ uri: item.imageUrl }} style={{ width: '100%', aspectRatio: 1 }} />
          <View style={{ padding: 10 }}>
            <Text style={{ fontWeight: '700', color: colors.ink }} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={[s.muted, { fontSize: 12 }]}>{item.dimensions}</Text>
            <Text style={{ color: colors.green, fontWeight: '800', marginTop: 4 }}>
              ${item.price.toFixed(2)}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

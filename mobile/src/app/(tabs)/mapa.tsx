import { useCallback, useState } from 'react';
import { Image, Platform, ScrollView, Text, View } from 'react-native';
import { FOTOS } from '../../components/ui';
import { useFocusEffect } from 'expo-router';
import { api, API_URL, GreenPoint } from '../../lib/api';
import { useTheme } from '../../lib/theme';
import { MapFrame } from '../../components/MapFrame';

export default function MapScreen() {
  const { colors, s, dark } = useTheme();
  const [points, setPoints] = useState<GreenPoint[]>([]);

  useFocusEffect(
    useCallback(() => {
      api<GreenPoint[]>('/green-points')
        .then(setPoints)
        .catch(() => {});
    }, []),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          paddingHorizontal: 18,
          paddingTop: Platform.OS === 'web' ? 26 : 54,
          paddingBottom: 12,
        }}
      >
        <Text style={s.h1} accessibilityRole="header">
          Puntos verdes
        </Text>
        <Text style={s.muted}>Lleva tus botellas a cualquiera de estos contenedores</Text>
      </View>
      <View
        style={{
          flex: 1,
          marginHorizontal: 14,
          borderRadius: 22,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <MapFrame uri={`${API_URL}/mapa${dark ? '?theme=dark' : ''}`} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{
          paddingHorizontal: 14,
          paddingTop: 12,
          paddingBottom: 14,
          gap: 10,
        }}
      >
        {points.map((p) => (
          <View key={p.id} style={[s.card, s.row, { padding: 8, width: 250, gap: 10 }]}>
            <Image source={FOTOS.contenedores} style={{ width: 58, height: 58, borderRadius: 12 }} accessibilityIgnoresInvertColors />
            <View style={{ flex: 1 }}>
              <Text style={s.bold} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={[s.muted, { fontSize: 12 }]} numberOfLines={2}>
                {p.location}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

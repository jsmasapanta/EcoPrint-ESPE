import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api, API_URL, GreenPoint } from '../../lib/api';
import { useTheme } from '../../lib/theme';
import { MapFrame } from '../../components/MapFrame';

export default function MapScreen() {
  const { colors, s, dark } = useTheme();
  const [points, setPoints] = useState<GreenPoint[]>([]);

  useFocusEffect(
    useCallback(() => {
      api<GreenPoint[]>('/green-points').then(setPoints).catch(() => {});
    }, []),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1 }}>
        <MapFrame uri={`${API_URL}/mapa${dark ? '?theme=dark' : ''}`} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.card }}
        contentContainerStyle={{ padding: 12, gap: 10 }}
      >
        {points.map((p) => (
          <View key={p.id} style={{ backgroundColor: colors.soft, borderRadius: 12, padding: 10, width: 200 }}>
            <Text style={s.bold} numberOfLines={1}>
              ♻️ {p.name}
            </Text>
            <Text style={[s.muted, { fontSize: 12 }]} numberOfLines={2}>
              {p.location}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

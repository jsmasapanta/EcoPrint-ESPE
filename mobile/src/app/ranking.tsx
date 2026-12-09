import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from '../lib/api';
import { useTheme } from '../lib/theme';
import { Card, ErrorText, ProgressBar, Screen, SectionTitle } from '../components/ui';

interface Ranking {
  top: { position: number; name: string; career: string | null; bottles: number; isMe: boolean }[];
  byCareer: { career: string; bottles: number; kgCo2: number }[];
}
const MEDAL = ['🥇', '🥈', '🥉'];

export default function RankingScreen() {
  const { colors, s } = useTheme();
  const [data, setData] = useState<Ranking | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api<Ranking>('/stats/ranking')
        .then(setData)
        .catch((e) => setError(e.message)),
    [],
  );
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const maxCareer = Math.max(1, ...(data?.byCareer.map((c) => c.bottles) ?? [1]));

  return (
    <Screen onRefresh={load}>
      <ErrorText>{error}</ErrorText>
      <Text style={s.h2}>Top recicladores del mes</Text>
      {data?.top.length === 0 ? <Text style={[s.muted, { marginTop: 8 }]}>Aún nadie recicla este mes. ¡Sé el primero!</Text> : null}
      {data?.top.map((t) => (
        <Card
          key={t.position}
          style={{
            marginTop: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            ...(t.isMe ? { borderColor: colors.green, borderWidth: 2 } : {}),
          }}
        >
          <Text style={{ fontSize: 24, width: 34, textAlign: 'center' }}>{MEDAL[t.position - 1] ?? `${t.position}.`}</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.bold}>
              {t.name}
              {t.isMe ? ' (tú)' : ''}
            </Text>
            <Text style={[s.muted, { fontSize: 12 }]}>{t.career ?? '—'}</Text>
          </View>
          <Text style={{ color: colors.green, fontWeight: '800' }}>{t.bottles} botellas</Text>
        </Card>
      ))}

      <SectionTitle>Carreras que más reciclan</SectionTitle>
      <Card>
        {data?.byCareer.map((c) => (
          <View key={c.career} style={{ marginBottom: 12 }}>
            <View style={[s.row, { justifyContent: 'space-between', marginBottom: 4 }]}>
              <Text style={[s.text, { flex: 1 }]} numberOfLines={1}>
                {c.career}
              </Text>
              <Text style={s.muted}>
                {c.bottles} · {c.kgCo2} kg CO₂
              </Text>
            </View>
            <ProgressBar value={c.bottles} max={maxCareer} color={colors.teal} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}

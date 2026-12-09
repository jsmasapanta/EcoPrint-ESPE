import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api, Notification } from '../lib/api';
import { useTheme } from '../lib/theme';
import { Card, ErrorText, Screen } from '../components/ui';

export default function Avisos() {
  const { colors, s } = useTheme();
  const [items, setItems] = useState<Notification[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ items: Notification[] }>('/notifications/mine');
      setItems(r.items);
      await api('/notifications/read-all', { method: 'POST' });
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen onRefresh={load}>
      <ErrorText>{error}</ErrorText>
      {items.length === 0 ? <Text style={s.muted}>No tienes avisos.</Text> : null}
      {items.map((n) => (
        <Card key={n.id} style={{ marginBottom: 10, ...(n.read ? {} : { borderColor: colors.green, borderWidth: 2 }) }}>
          <Text style={s.bold}>{n.title}</Text>
          <Text style={[s.muted, { marginTop: 4 }]}>{n.body}</Text>
          <Text style={[s.muted, { fontSize: 11, marginTop: 6 }]}>
            {new Date(n.createdAt).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' })}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}

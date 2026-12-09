import { Text } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { Loading } from '../../components/ui';

const icon = (emoji: string) => ({ focused }: { focused: boolean }) => (
  <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>
);

export default function TabsLayout() {
  const { user, loading } = useAuth();
  const { colors } = useTheme();
  if (loading) return <Loading />;
  if (!user) return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        headerStyle: { backgroundColor: colors.card },
        headerTitleStyle: { color: colors.ink, fontWeight: '700' },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: icon('🏠') }} />
      <Tabs.Screen name="tienda" options={{ title: 'Tienda', tabBarIcon: icon('🎁') }} />
      <Tabs.Screen name="scan" options={{ title: 'Reciclar', tabBarIcon: icon('📷') }} />
      <Tabs.Screen name="mapa" options={{ title: 'Puntos verdes', tabBarLabel: 'Mapa', tabBarIcon: icon('🗺️') }} />
      <Tabs.Screen name="profile" options={{ title: 'Mi perfil', tabBarLabel: 'Perfil', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}

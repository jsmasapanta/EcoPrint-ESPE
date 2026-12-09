import { Platform } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { IconName, Ionicons, Loading } from '../../components/ui';

export default function TabsLayout() {
  const { user, loading } = useAuth();
  const { colors } = useTheme();
  if (loading) return <Loading />;
  if (!user) return <Redirect href="/login" />;

  const icon = (on: IconName, off: IconName) =>
    function TabIcon({ focused, color }: { focused: boolean; color: any }) {
      return <Ionicons name={focused ? on : off} size={23} color={color} />;
    };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: {
          height: Platform.OS === 'web' ? 64 : 70,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'web' ? 8 : 12,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.tabBar,
        },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Reciclar',
          tabBarIcon: icon('scan-circle', 'scan-circle-outline'),
        }}
      />
      <Tabs.Screen
        name="tienda"
        options={{
          title: 'Tienda',
          tabBarIcon: icon('bag-handle', 'bag-handle-outline'),
        }}
      />
      <Tabs.Screen name="mapa" options={{ title: 'Mapa', tabBarIcon: icon('map', 'map-outline') }} />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          tabBarIcon: icon('person', 'person-outline'),
        }}
      />
    </Tabs>
  );
}

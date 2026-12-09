import { Platform, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../lib/auth';
import { shadow, useTheme } from '../../lib/theme';
import { IconName, Ionicons, Loading } from '../../components/ui';

export default function TabsLayout() {
  const { user, loading } = useAuth();
  const { colors, dark } = useTheme();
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
          position: 'absolute',
          left: 14,
          right: 14,
          bottom: Platform.OS === 'web' ? 14 : 18,
          height: 72,
          paddingTop: 8,
          paddingBottom: 12,
          borderRadius: 24,
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.tabBar,
          ...shadow(dark, 1.5),
        },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen name="tienda" options={{ title: 'Tienda', tabBarIcon: icon('gift', 'gift-outline') }} />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Reciclar',
          tabBarLabel: () => null,
          tabBarAccessibilityLabel: 'Reciclar',
          tabBarIcon: () => (
            <View style={[{ marginTop: -26, borderRadius: 30 }, shadow(dark, 1.6)]}>
              <LinearGradient
                colors={colors.grad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 30,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 4,
                  borderColor: colors.bg,
                }}
              >
                <Ionicons name="scan" size={26} color="#fff" />
              </LinearGradient>
            </View>
          ),
        }}
      />
      <Tabs.Screen name="mapa" options={{ title: 'Mapa', tabBarIcon: icon('map', 'map-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: icon('person-circle', 'person-circle-outline') }} />
    </Tabs>
  );
}

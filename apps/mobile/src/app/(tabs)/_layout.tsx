import { Text } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.45 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const isOwner = session?.user.role === 'OWNER';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#B42318',
        tabBarInactiveTintColor: '#78716C',
        tabBarLabelStyle: { fontFamily: 'Poppins_500Medium', fontSize: 11 },
        tabBarStyle: { height: 58 + insets.bottom, paddingBottom: 6 + insets.bottom, paddingTop: 6, backgroundColor: '#fff' },
        sceneStyle: { backgroundColor: '#FAF7F5' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Sell', tabBarIcon: icon('⚖️') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('🧾') }} />
      {/* only owners see their sales graph; cashiers do not get this tab */}
      <Tabs.Screen name="sales" options={{ title: 'Sales', tabBarIcon: icon('📈'), href: isOwner ? undefined : null }} />
      <Tabs.Screen name="myday" options={{ title: 'My day', tabBarIcon: icon('🧮') }} />
      <Tabs.Screen name="customers" options={{ title: 'Customers', tabBarIcon: icon('🤝') }} />
      <Tabs.Screen name="stock" options={{ title: 'Stock', tabBarIcon: icon('📦') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('⚙️') }} />
    </Tabs>
  );
}

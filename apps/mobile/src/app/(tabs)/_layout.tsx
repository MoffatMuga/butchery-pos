import type { ColorValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Outline icon when idle, filled icon in the brand red when the tab is open */
const icon = (idle: IconName, active: IconName) =>
  function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return <Ionicons name={focused ? active : idle} size={24} color={color as string} />;
  };

/**
 * Five tabs fit a phone comfortably. Sales graph, Stock and Settings live under "More";
 * they stay registered here (hidden from the bar) so the More screen can open them.
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  void session;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#B42318',
        tabBarInactiveTintColor: '#A8A29E',
        tabBarLabelStyle: { fontFamily: 'Poppins_500Medium', fontSize: 11 },
        tabBarStyle: { height: 58 + insets.bottom, paddingBottom: 6 + insets.bottom, paddingTop: 6, backgroundColor: '#fff' },
        sceneStyle: { backgroundColor: '#FAF7F5' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Sell', tabBarIcon: icon('scale-outline', 'scale') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('receipt-outline', 'receipt') }} />
      <Tabs.Screen name="myday" options={{ title: 'My day', tabBarIcon: icon('calculator-outline', 'calculator') }} />
      <Tabs.Screen name="customers" options={{ title: 'Customers', tabBarIcon: icon('people-outline', 'people') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: icon('grid-outline', 'grid') }} />
      {/* opened from More */}
      <Tabs.Screen name="sales" options={{ href: null }} />
      <Tabs.Screen name="stock" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
    </Tabs>
  );
}

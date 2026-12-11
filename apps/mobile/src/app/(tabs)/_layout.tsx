import type { ColorValue } from 'react-native';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';

export const unstable_settings = { initialRouteName: 'index' };

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Outline icon when idle, filled icon in the brand red when the tab is open */
const icon = (idle: IconName, active: IconName) =>
  function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return <Ionicons name={focused ? active : idle} size={24} color={color as string} />;
  };

/**
 * The Sell tab: a big round button in the middle of the bar, raised above the others.
 * Everything else stays a normal icon and label.
 */
function SellButton(props: { onPress?: ((e: never) => void) | null; accessibilityState?: { selected?: boolean } }) {
  const { c } = useTheme();
  const focused = !!props.accessibilityState?.selected;
  return (
    <Pressable
      onPress={props.onPress as never}
      accessibilityRole="button"
      accessibilityLabel="Sell"
      style={{ flex: 1, alignItems: 'center' }}
    >
      <View
        style={{
          marginTop: -16,
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: focused ? '#912015' : '#B42318',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 4,
          borderColor: c.surface,
          shadowColor: '#B42318',
          shadowOpacity: 0.35,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        }}
      >
        <Ionicons name="scale" size={30} color="#fff" />
      </View>
      <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 11, color: c.brand, marginTop: 2 }}>Sell</Text>
    </Pressable>
  );
}

/**
 * Hidden from the bar but still part of the navigator. (href: null removes the route
 * altogether, so opening it from More just fell back to the first tab.)
 */
const HIDDEN = { tabBarButton: () => null, tabBarItemStyle: { display: 'none' as const } };

/**
 * Five tabs fit a phone comfortably. Sales graph, Stock and Settings live under "More";
 * they stay registered here (hidden from the bar) so the More screen can open them.
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { c } = useTheme();
  void session;
  return (
    <Tabs
      screenOptions={{
      tabBarHideOnKeyboard: true, // the bar would only sit on top of the keyboard and hide more of the screen
        headerShown: false,
        tabBarActiveTintColor: c.brand,
        tabBarInactiveTintColor: c.placeholder,
        tabBarLabelStyle: { fontFamily: 'Poppins_500Medium', fontSize: 11 },
        tabBarStyle: {
          height: 64 + insets.bottom,
          paddingBottom: 6 + insets.bottom,
          paddingTop: 6,
          backgroundColor: c.surface,
          borderTopWidth: 0,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          overflow: 'visible',
          shadowColor: '#000',
          shadowOpacity: 0.1,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: -3 },
          elevation: 14,
        },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('receipt-outline', 'receipt') }} />
      <Tabs.Screen name="myday" options={{ title: 'My day', tabBarIcon: icon('calculator-outline', 'calculator') }} />
      <Tabs.Screen name="index" options={{ title: 'Sell', tabBarIcon: icon('scale-outline', 'scale'), tabBarButton: (p) => <SellButton {...(p as object)} /> }} />
      <Tabs.Screen name="customers" options={{ title: 'Customers', tabBarIcon: icon('people-outline', 'people') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: icon('grid-outline', 'grid') }} />
      {/* opened from More */}
      <Tabs.Screen name="sales" options={{ ...HIDDEN }} />
      <Tabs.Screen name="stock" options={{ ...HIDDEN }} />
      <Tabs.Screen name="settings" options={{ ...HIDDEN }} />
    </Tabs>
  );
}

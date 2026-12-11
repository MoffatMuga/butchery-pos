import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, T } from '@/components/ui';
import { useTheme, type ThemeMode } from '@/lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const CHOICES: { mode: ThemeMode; icon: IconName; label: string }[] = [
  { mode: 'light', icon: 'sunny', label: 'Light mode' },
  { mode: 'dark', icon: 'moon', label: 'Dark mode' },
  { mode: 'system', icon: 'phone-portrait-outline', label: 'Follow phone setting' },
];

/** Light, dark, or follow the phone: three icons. The choice is remembered on this phone. */
export default function AppearanceCard() {
  const { mode, setMode, c } = useTheme();
  return (
    <Card>
      <T weight="semibold">Appearance</T>
      <View className="flex-row gap-3 mt-3">
        {CHOICES.map((o) => {
          const on = mode === o.mode;
          return (
            <Pressable
              key={o.mode}
              onPress={() => setMode(o.mode)}
              accessibilityRole="button"
              accessibilityLabel={o.label}
              accessibilityState={{ selected: on }}
              className={`h-12 w-12 rounded-full border items-center justify-center ${on ? 'bg-brand-600 border-brand-600' : 'bg-surface border-stone-300'}`}
            >
              <Ionicons name={o.icon} size={22} color={on ? '#fff' : c.icon} />
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

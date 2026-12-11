import { Pressable, View } from 'react-native';
import { Card, T } from '@/components/ui';
import { useTheme, type ThemeMode } from '@/lib/theme';

const CHOICES: { mode: ThemeMode; label: string }[] = [
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
  { mode: 'system', label: 'Phone setting' },
];

/** Light, dark, or follow the phone. The choice is remembered on this phone. */
export default function AppearanceCard() {
  const { mode, setMode } = useTheme();
  return (
    <Card>
      <T weight="semibold">Appearance</T>
      <T className="text-xs text-stone-500 mt-0.5">Dark mode is easier on the eyes at night.</T>
      <View className="flex-row gap-2 mt-3">
        {CHOICES.map((o) => {
          const on = mode === o.mode;
          return (
            <Pressable key={o.mode} onPress={() => setMode(o.mode)} className={`flex-1 rounded-xl border py-2.5 items-center ${on ? 'bg-brand-600 border-brand-600' : 'bg-surface border-stone-300'}`}>
              <T weight="semibold" className={`text-sm ${on ? 'text-white' : 'text-stone-600'}`}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

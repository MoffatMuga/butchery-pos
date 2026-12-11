import { useState } from 'react';
import { Pressable, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TI from '@/components/TI';
import { useTheme } from '@/lib/theme';

/** A password box with an eye button to show or hide what was typed. */
export default function PasswordField({ className = '', ...props }: Omit<TextInputProps, 'secureTextEntry'> & { className?: string }) {
  const { c } = useTheme();
  const [shown, setShown] = useState(false);
  return (
    <View className="relative justify-center">
      <TI
        {...props}
        secureTextEntry={!shown}
        autoCapitalize="none"
        autoCorrect={false}
        className={`bg-surface border border-stone-300 focus:border-brand-600 rounded-xl pl-4 pr-12 py-3.5 text-base font-poppins text-ink ${className}`}
      />
      <Pressable onPress={() => setShown((v) => !v)} hitSlop={10} className="absolute right-0 h-full w-12 items-center justify-center" accessibilityLabel={shown ? 'Hide password' : 'Show password'}>
        <Ionicons name={shown ? 'eye-off-outline' : 'eye-outline'} size={22} color={c.muted} />
      </Pressable>
    </View>
  );
}

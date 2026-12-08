import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PasswordField from '@/components/PasswordField';
import { Button, T } from '@/components/ui';
import { API_URL } from '@/lib/config';
import { useSession } from '@/lib/session';

const TYPES: { value: string; label: string }[] = [
  { value: 'BUTCHERY', label: '🥩 Butchery' },
  { value: 'FISH', label: '🐟 Fish' },
  { value: 'CEREALS', label: '🌾 Cereals' },
  { value: 'GROCERY', label: '🍅 Groceries' },
  { value: 'LAUNDRY', label: '🧺 Laundry' },
  { value: 'GAS', label: '🔥 Gas' },
  { value: 'OTHER', label: '🛒 Other' },
];

const WEB = (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');

export default function Signup() {
  const { register } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [shopType, setShopType] = useState('BUTCHERY');
  const [shopName, setShopName] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strong = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
  const ready = shopName.trim() && location.trim().length >= 2 && /^\S+@\S+\.\S+$/.test(email.trim()) && ownerName.trim() && phone.trim().length >= 9 && strong && confirm === password && accept;

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await register(API_URL, {
        shopName: shopName.trim(),
        shopType,
        location: location.trim(),
        email: email.trim().toLowerCase(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        password,
        acceptTerms: true,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the account');
    } finally {
      setBusy(false);
    }
  }

  const input = 'bg-white border border-stone-300 rounded-xl px-4 py-3.5 text-base font-poppins text-ink';
  const label = 'text-sm mb-1.5 mt-4';

  return (
    <KeyboardAvoidingView className="flex-1 bg-paper" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }} className="px-6">
        <T weight="bold" className="text-2xl">
          Start your free trial
        </T>
        <T className="text-stone-500 text-sm mt-1">14 days, everything included. No card needed.</T>

        <T weight="medium" className={label}>
          What do you sell?
        </T>
        <View className="flex-row flex-wrap gap-2">
          {TYPES.map((t) => (
            <Pressable
              key={t.value}
              onPress={() => setShopType(t.value)}
              className={`px-3.5 py-2.5 rounded-full border ${shopType === t.value ? 'bg-brand-600 border-brand-600' : 'bg-white border-stone-300'}`}
            >
              <Text className={`font-poppins text-sm ${shopType === t.value ? 'text-white' : 'text-ink'}`}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
        <T className="text-xs text-stone-500 mt-1.5">
          {shopType === 'OTHER' ? 'You will add your own items and prices right after signing up.' : 'We list common items for you. You set the price of each one before it can be sold.'}
        </T>

        <T weight="medium" className={label}>
          Shop name
        </T>
        <TextInput value={shopName} onChangeText={setShopName} placeholder="e.g. Mama Achieng Butchery" placeholderTextColor="#A8A29E" maxLength={60} className={input} />

        <T weight="medium" className={label}>
          Shop location
        </T>
        <TextInput value={location} onChangeText={setLocation} placeholder="Town or area, e.g. Homa Bay town" placeholderTextColor="#A8A29E" maxLength={80} className={input} />

        <T weight="medium" className={label}>
          Your name
        </T>
        <TextInput value={ownerName} onChangeText={setOwnerName} placeholder="Your full name" placeholderTextColor="#A8A29E" maxLength={60} className={input} />

        <T weight="medium" className={label}>
          Your email
        </T>
        <TextInput value={email} onChangeText={setEmail} placeholder="you@gmail.com" placeholderTextColor="#A8A29E" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={120} className={input} />
        <T className="text-xs text-stone-500 mt-1.5">You will need it to reset your password. You can confirm it later from More, then Password and email.</T>

        <T weight="medium" className={label}>
          Your phone number
        </T>
        <TextInput value={phone} onChangeText={setPhone} placeholder="07XX XXX XXX" placeholderTextColor="#A8A29E" keyboardType="phone-pad" className={input} />
        <T className="text-xs text-stone-500 mt-1">You will sign in with this number.</T>

        <T weight="medium" className={label}>
          Password
        </T>
        <PasswordField value={password} onChangeText={setPassword} placeholder="At least 8, with a letter and a number" />

        <T weight="medium" className={label}>
          Confirm password
        </T>
        <PasswordField value={confirm} onChangeText={setConfirm} placeholder="Type the password again" />
        {confirm && confirm !== password ? <T className="text-xs text-amber-700 mt-1">The passwords do not match yet.</T> : null}

        <Pressable onPress={() => setAccept((v) => !v)} className="flex-row items-start gap-3 mt-5">
          <View className={`h-6 w-6 rounded-md border items-center justify-center ${accept ? 'bg-brand-600 border-brand-600' : 'bg-white border-stone-400'}`}>
            {accept ? <Text className="text-white text-xs">✓</Text> : null}
          </View>
          <T className="flex-1 text-sm text-stone-700">
            I agree to the{' '}
            <T className="text-brand-700 underline" onPress={WEB ? () => Linking.openURL(`${WEB}/terms`) : undefined}>
              Terms
            </T>{' '}
            and{' '}
            <T className="text-brand-700 underline" onPress={WEB ? () => Linking.openURL(`${WEB}/privacy`) : undefined}>
              Privacy Policy
            </T>
            .
          </T>
        </Pressable>

        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3 mt-4">
            <T className="text-red-800 text-sm">{error}</T>
          </View>
        ) : null}

        <Button title="Create my shop" onPress={submit} loading={busy} disabled={!ready} className="mt-6" />
        <Pressable onPress={() => router.back()} className="mt-5 self-center" hitSlop={8}>
          <T className="text-stone-500 text-sm">I already have an account</T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

import { KMark } from '@/components/Splash';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PasswordField from '@/components/PasswordField';
import { Button, T } from '@/components/ui';
import { api, normalizeBaseUrl } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { useSession } from '@/lib/session';
import TI from '@/components/TI';
import { useTheme } from '@/lib/theme';

export default function Login() {
  const { c } = useTheme();
  const { login } = useSession();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [step, setStep] = useState<'phone' | 'password'>('phone');
  const [noAccount, setNoAccount] = useState(false);
  const [phone, setPhone] = useState(''); // the email or phone number typed
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkPhone() {
    setError(null);
    setNoAccount(false);
    setBusy(true);
    try {
      if (!API_URL) throw new Error('This app was built without a server address.');
      const res = await api.checkAccount(API_URL, phone.trim());
      if (res.exists) setStep('password');
      else setNoAccount(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not check that. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await login(API_URL, phone.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  }

  const input = 'bg-surface border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3.5 text-base font-poppins text-ink';

  return (
    <KeyboardAvoidingView className="flex-1 bg-paper" behavior={undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }}
        className="px-6"
      >
        <View className="items-center mb-8">
          <View className="mb-4">
            <KMark size={80} />
          </View>
          <T weight="bold" className="text-2xl">
            Kilo Pay POS
          </T>
          <T className="text-stone-500 text-sm mt-1">Weigh. Sell. Print. Track.</T>
        </View>

        {step === 'phone' ? (
          <>
            <T weight="medium" className="text-sm mb-1.5">
              Email or phone number
            </T>
            <TI
              value={phone}
              onChangeText={(v) => {
                setPhone(v);
                setNoAccount(false);
              }}
              placeholder="you@gmail.com (cashiers: phone number)"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              className={input}
            />
            {noAccount ? (
              <View className="bg-amber-50 border border-amber-200 rounded-xl p-3 mt-4">
                <T className="text-amber-900 text-sm">No account uses this. Check it for a typo, or create an account below.</T>
              </View>
            ) : null}
            {error ? (
              <View className="bg-red-50 border border-red-200 rounded-xl p-3 mt-4">
                <T className="text-red-800 text-sm">{error}</T>
              </View>
            ) : null}
            <Button title="Continue" onPress={checkPhone} loading={busy} disabled={!(phone.includes('@') ? /^\S+@\S+\.\S+$/.test(phone.trim()) : phone.replace(/\D/g, '').length >= 9)} className="mt-6" />
          </>
        ) : (
          <>
            <Pressable
              onPress={() => {
                setStep('phone');
                setPassword('');
                setError(null);
              }}
              className="flex-row items-center gap-1.5 mb-4"
              hitSlop={8}
            >
              <Ionicons name="arrow-back" size={16} color={c.muted} />
              <T className="text-stone-500 text-sm">{phone}</T>
            </Pressable>
            <T weight="medium" className="text-sm mb-1.5">
              Password
            </T>
            <PasswordField value={password} onChangeText={setPassword} placeholder="Password" autoFocus />
            {error ? (
              <View className="bg-red-50 border border-red-200 rounded-xl p-3 mt-4">
                <T className="text-red-800 text-sm">{error}</T>
              </View>
            ) : null}
            <Button title="Sign in" onPress={submit} loading={busy} disabled={!password} className="mt-6" />
          </>
        )}

        <Pressable onPress={() => router.push({ pathname: '/forgot', params: { phone } })} className="mt-4 self-center" hitSlop={8}>
          <T weight="semibold" className="text-brand-700 text-sm">
            Forgot your password?
          </T>
        </Pressable>
        <T className="text-xs text-stone-500 text-center mt-1.5">Cashiers sign in with their phone number. Forgot it? Ask your shop owner.</T>

        <Pressable onPress={() => router.push('/signup')} className="mt-5 self-center" hitSlop={8}>
          <T weight="semibold" className="text-brand-700 text-sm">
            New here? Start your 7-day free trial
          </T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

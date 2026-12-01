import { useState } from 'react';
import { useRouter } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PasswordField from '@/components/PasswordField';
import { Button, T } from '@/components/ui';
import { api, normalizeBaseUrl } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function Login() {
  const { login, savedApiUrl } = useSession();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [step, setStep] = useState<'phone' | 'password'>('phone');
  const [noAccount, setNoAccount] = useState(false);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [apiUrl, setApiUrl] = useState(savedApiUrl);
  const [showServer, setShowServer] = useState(!savedApiUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkPhone() {
    setError(null);
    setNoAccount(false);
    setBusy(true);
    try {
      const base = normalizeBaseUrl(apiUrl);
      if (!base) {
        setShowServer(true);
        throw new Error('Enter the server address first.');
      }
      const res = await api.checkPhone(base, phone);
      if (res.exists) setStep('password');
      else setNoAccount(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not check that number');
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await login(apiUrl, phone, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  }

  const input = 'bg-white border border-stone-300 rounded-xl px-4 py-3.5 text-base font-poppins text-ink';

  return (
    <KeyboardAvoidingView className="flex-1 bg-paper" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }}
        className="px-6"
      >
        <View className="items-center mb-8">
          <View className="bg-brand-600 w-20 h-20 rounded-3xl items-center justify-center mb-4">
            <Ionicons name="scale-outline" size={40} color="#fff" />
          </View>
          <T weight="bold" className="text-2xl">
            Kilo Pay POS
          </T>
          <T className="text-stone-500 text-sm mt-1">Weigh. Sell. Print. Track.</T>
        </View>

        {step === 'phone' ? (
          <>
            <T weight="medium" className="text-sm mb-1.5">
              Phone number
            </T>
            <TextInput
              value={phone}
              onChangeText={(v) => {
                setPhone(v);
                setNoAccount(false);
              }}
              placeholder="07XX XXX XXX"
              placeholderTextColor="#A8A29E"
              keyboardType="phone-pad"
              autoComplete="tel"
              className={input}
            />
            {noAccount ? (
              <View className="bg-amber-50 border border-amber-200 rounded-xl p-3 mt-4">
                <T className="text-amber-900 text-sm">No account uses this number. Check it for a typo, or create a shop below.</T>
              </View>
            ) : null}
            {error ? (
              <View className="bg-red-50 border border-red-200 rounded-xl p-3 mt-4">
                <T className="text-red-800 text-sm">{error}</T>
              </View>
            ) : null}
            <Button title="Continue" onPress={checkPhone} loading={busy} disabled={phone.replace(/\D/g, '').length < 9} className="mt-6" />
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
              <Ionicons name="arrow-back" size={16} color="#78716C" />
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

        <T className="text-xs text-stone-500 text-center mt-4">
          Forgot your password? Cashiers: ask your shop owner. Owners: contact support{process.env.EXPO_PUBLIC_SUPPORT_PHONE ? ` on ${process.env.EXPO_PUBLIC_SUPPORT_PHONE}` : ''}.
        </T>

        <Pressable onPress={() => router.push('/signup')} className="mt-5 self-center" hitSlop={8}>
          <T weight="semibold" className="text-brand-700 text-sm">
            New here? Start your 14-day free trial
          </T>
        </Pressable>

        <Pressable onPress={() => setShowServer((v) => !v)} className="mt-6 self-center" hitSlop={8}>
          <T className="text-stone-500 text-sm">{showServer ? 'Hide server settings' : 'Server settings'}</T>
        </Pressable>

        {showServer ? (
          <View className="mt-3">
            <T weight="medium" className="text-sm mb-1.5">
              Server address
            </T>
            <TextInput
              value={apiUrl}
              onChangeText={setApiUrl}
              placeholder="http://192.168.1.20:3000"
              placeholderTextColor="#A8A29E"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              className={input}
            />
            <T className="text-xs text-stone-500 mt-1.5">
              While testing, use your computer's Wi-Fi address and port 3000. Your phone and computer must be on the same Wi-Fi.
            </T>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

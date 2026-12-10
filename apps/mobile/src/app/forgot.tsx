import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PasswordField from '@/components/PasswordField';
import { Button, T } from '@/components/ui';
import { api } from '@/lib/api';
import { API_URL } from '@/lib/config';

const input = 'bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3.5 text-base font-poppins text-ink';

/** Owners: a 6-digit code goes to the email they confirmed, then they choose a new password. */
export default function Forgot() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string }>();
  const [step, setStep] = useState<'phone' | 'code' | 'done'>('phone');
  const [phone, setPhone] = useState(params.phone ?? '');
  const [code, setCode] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    setBusy(true);
    setError(null);
    try {
      await api.forgotPassword(API_URL, phone);
      setStep('code');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the code. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword(API_URL, phone, code.trim(), next);
      setStep('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-paper" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }} className="px-6">
        <Pressable onPress={() => router.replace('/login')} className="flex-row items-center gap-1.5 mb-6" hitSlop={8}>
          <Ionicons name="arrow-back" size={16} color="#78716C" />
          <T className="text-stone-500 text-sm">Back to sign in</T>
        </Pressable>
        <T weight="bold" className="text-2xl">
          Reset your password
        </T>

        {step === 'phone' ? (
          <>
            <T className="text-stone-500 text-sm mt-1">Enter the email you sign in with. If it belongs to an owner with a confirmed email, we send a 6-digit code there.</T>
            <T weight="medium" className="text-sm mb-1.5 mt-5">
              Email or phone number
            </T>
            <TextInput value={phone} onChangeText={setPhone} placeholder="you@gmail.com" placeholderTextColor="#A8A29E" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} className={input} />
            {error ? <T className="text-red-700 text-sm mt-3">{error}</T> : null}
            <Button title="Send me a code" onPress={sendCode} loading={busy} disabled={phone.trim().length < 5} className="mt-6" />
            <T className="text-xs text-stone-500 mt-4">Cashiers cannot reset by email. Ask your shop owner to set a new password for you.</T>
          </>
        ) : null}

        {step === 'code' ? (
          <>
            <View className="bg-green-50 border border-green-200 rounded-xl p-3 mt-3">
              <T className="text-green-900 text-sm">If that number has an owner account with a confirmed email, a code is on its way. It works for 10 minutes. Check spam too.</T>
            </View>
            <T weight="medium" className="text-sm mb-1.5 mt-5">
              6-digit code
            </T>
            <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} placeholder="123456" placeholderTextColor="#A8A29E" keyboardType="number-pad" maxLength={6} className={input} />
            <T weight="medium" className="text-sm mb-1.5 mt-4">
              New password
            </T>
            <PasswordField value={next} onChangeText={setNext} placeholder="New password" />
            <PasswordField value={confirm} onChangeText={setConfirm} placeholder="Type it again" className="mt-2" />
            {confirm && confirm !== next ? <T className="text-xs text-amber-700 mt-1.5">The passwords do not match yet.</T> : null}
            <T className="text-xs text-stone-500 mt-1.5">At least 8 characters, with a letter and a number.</T>
            {error ? <T className="text-red-700 text-sm mt-3">{error}</T> : null}
            <Button title="Save new password" onPress={save} loading={busy} disabled={code.length !== 6 || next.length < 8 || next !== confirm} className="mt-5" />
            <Pressable onPress={sendCode} disabled={busy} className="mt-4 self-center" hitSlop={8}>
              <T className="text-brand-700 text-sm">Send a new code</T>
            </Pressable>
          </>
        ) : null}

        {step === 'done' ? (
          <>
            <View className="bg-green-50 border border-green-200 rounded-xl p-3 mt-3">
              <T className="text-green-900 text-sm">Your password is changed. Sign in with your email and the new password.</T>
            </View>
            <Button title="Go to sign in" onPress={() => router.replace('/login')} className="mt-6" />
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

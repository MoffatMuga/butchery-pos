import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PasswordField from '@/components/PasswordField';
import { Button, T } from '@/components/ui';
import { useSession } from '@/lib/session';
import TI from '@/components/TI';

const WEB = (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');

/**
 * Sign up, step 1 of 3: your name, email and password.
 * Then: confirm the email with a code (verify), then create the shop (shop). The tabs only open after step 3.
 */
export default function Signup() {
  const { signup } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strong = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

  async function submit() {
    const problem = !(ownerName.trim().length >= 2)
      ? 'Type your name.'
      : !/^\S+@\S+\.\S+$/.test(email.trim())
        ? 'Type a valid email address.'
        : !strong
          ? 'Your password must be at least 8 characters, with letters and numbers.'
          : confirm !== password
            ? 'The two passwords do not match.'
            : !accept
              ? 'Please accept the terms to continue.'
              : null;
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await signup({ ownerName: ownerName.trim(), email: email.trim().toLowerCase(), password, acceptTerms: true });
      // the app moves on to "Confirm your email" by itself
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the account');
    } finally {
      setBusy(false);
    }
  }

  const input = 'bg-surface border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3.5 text-base font-poppins text-ink';
  const label = 'text-sm mb-1.5 mt-4';

  return (
    <KeyboardAvoidingView className="flex-1 bg-paper" behavior={undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }} className="px-6">
        <T className="text-xs text-stone-500">Step 1 of 3</T>
        <T weight="bold" className="text-2xl mt-1">
          Create your account
        </T>
        <T className="text-stone-500 text-sm mt-1">7 days free, everything included. No card needed.</T>

        <T weight="medium" className={label}>
          Your name
        </T>
        <TI value={ownerName} onChangeText={setOwnerName} placeholder="Your full name" maxLength={60} autoComplete="name" className={input} />

        <T weight="medium" className={label}>
          Email
        </T>
        <TI value={email} onChangeText={setEmail} placeholder="you@gmail.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={120} className={input} />
        <T className="text-xs text-stone-500 mt-1.5">You will sign in with this email. We send a code to it next.</T>

        <T weight="medium" className={label}>
          Password
        </T>
        <PasswordField value={password} onChangeText={setPassword} placeholder="At least 8, with a letter and a number" />
        <T className={`text-xs mt-1 ${password.length > 0 && !strong ? 'text-amber-700' : 'text-stone-500'}`}>
          Password must be at least 8 characters, with letters and numbers.
        </T>

        <T weight="medium" className={label}>
          Confirm password
        </T>
        <PasswordField value={confirm} onChangeText={setConfirm} placeholder="Type the password again" />
        {confirm && confirm !== password ? <T className="text-xs text-amber-700 mt-1">The passwords do not match yet.</T> : null}

        <Pressable onPress={() => setAccept((v) => !v)} className="flex-row items-start gap-3 mt-5">
          <View className={`h-6 w-6 rounded-md border items-center justify-center ${accept ? 'bg-brand-600 border-brand-600' : 'bg-surface border-stone-400'}`}>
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

        <Button title="Continue" onPress={submit} loading={busy} className="mt-6" />
        <Pressable onPress={() => router.back()} className="mt-5 self-center" hitSlop={8}>
          <T className="text-stone-500 text-sm">I already have an account</T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

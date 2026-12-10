import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

/** Sign up, step 2 of 3: the 6-digit code that was emailed. No tabs are shown until the shop is created. */
export default function Verify() {
  const { session, markEmailVerified, logout } = useSession();
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // the server waits a minute between codes, so the button counts down too
  const [wait, setWait] = useState(60);
  const email = session?.user.email ?? '';

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function confirm() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await api.verifyEmail(session.apiUrl, session.token, code.trim());
      await markEmailVerified(); // the app moves on to "Set up your shop" by itself
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That code did not work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function sendAgain() {
    if (!session) return;
    setSending(true);
    setError(null);
    setNote(null);
    try {
      await api.sendEmailCode(session.apiUrl, session.token);
      setNote(`A new code is on its way to ${email}. Check spam too.`);
      setWait(60);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the code. Try again in a minute.');
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-paper" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }} className="px-6">
        <T className="text-xs text-stone-500">Step 2 of 3</T>
        <T weight="bold" className="text-2xl mt-1">
          Confirm your email
        </T>
        <T className="text-stone-500 text-sm mt-1">
          We sent a 6-digit code to {email ? <T weight="semibold">{email}</T> : 'your email'}. It works for 10 minutes. Check your spam folder too.
        </T>

        <T weight="medium" className="text-sm mb-1.5 mt-6">
          Code
        </T>
        <TextInput
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          placeholder="123456"
          placeholderTextColor="#A8A29E"
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3.5 text-2xl font-poppins-semibold text-ink text-center tracking-widest"
        />

        {note ? (
          <View className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 mt-4">
            <T className="text-emerald-800 text-sm">{note}</T>
          </View>
        ) : null}
        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3 mt-4">
            <T className="text-red-800 text-sm">{error}</T>
          </View>
        ) : null}

        <Button title="Confirm email" onPress={confirm} loading={busy} disabled={code.length !== 6} className="mt-6" />

        <Pressable onPress={sendAgain} disabled={sending || wait > 0} className="mt-5 self-center" hitSlop={8}>
          <T weight="semibold" className={wait > 0 || sending ? 'text-stone-400 text-sm' : 'text-brand-700 text-sm'}>
            {wait > 0 ? `Send a new code (${wait}s)` : sending ? 'Sending…' : 'Send a new code'}
          </T>
        </Pressable>
        <Pressable onPress={() => void logout()} className="mt-4 self-center" hitSlop={8}>
          <T className="text-stone-500 text-sm">Wrong email? Start again</T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

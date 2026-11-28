import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, ScreenHeader, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

const input = 'bg-white border border-stone-300 rounded-xl px-4 py-3 text-base font-poppins text-ink';

export default function AccountPage() {
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function save() {
    if (!session) return;
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      await api.changePassword(session.apiUrl, session.token, current, next);
      setDone(true);
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Change password" subtitle={session?.user.name} />
      <ScrollView contentContainerClassName="px-4 pb-24" keyboardShouldPersistTaps="handled">
        <Card>
          <TextInput value={current} onChangeText={setCurrent} placeholder="Current password" placeholderTextColor="#A8A29E" secureTextEntry autoCapitalize="none" className={input} />
          <TextInput value={next} onChangeText={setNext} placeholder="New password" placeholderTextColor="#A8A29E" secureTextEntry autoCapitalize="none" className={`${input} mt-2`} />
          <TextInput value={confirm} onChangeText={setConfirm} placeholder="Type the new password again" placeholderTextColor="#A8A29E" secureTextEntry autoCapitalize="none" className={`${input} mt-2`} />
          {confirm && confirm !== next ? <T className="text-xs text-amber-700 mt-1.5">The passwords do not match yet.</T> : null}
          <T className="text-xs text-stone-500 mt-1.5">At least 8 characters, with a letter and a number.</T>
          {error ? <T className="text-red-700 text-sm mt-3">{error}</T> : null}
          {done ? <T className="text-green-700 text-sm mt-3">Password changed.</T> : null}
          <Button title="Change password" onPress={save} loading={busy} disabled={!current || next.length < 8 || next !== confirm} className="mt-3" />
        </Card>
      </ScrollView>
    </View>
  );
}

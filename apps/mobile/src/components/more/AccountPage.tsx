import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PasswordField from '@/components/PasswordField';
import { Button, Card, ScreenHeader, T } from '@/components/ui';
import { api } from '@/lib/api';
import { setEmailState, useEmailState } from '@/lib/emailstate';
import { useKeyboardHeight } from '@/lib/keyboard';
import { useSession } from '@/lib/session';
import TI from '@/components/TI';

const input = 'bg-surface border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3 text-base font-poppins text-ink';

export default function AccountPage() {
  const insets = useSafeAreaInsets();
  const { session, logout } = useSession();
  const [delPw, setDelPw] = useState('');
  const [delBusy, setDelBusy] = useState(false);
  const [delErr, setDelErr] = useState<string | null>(null);
  const kb = useKeyboardHeight();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const isOwner = session?.user.role === 'OWNER';
  const em = useEmailState(session);
  const [addr, setAddr] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [mBusy, setMBusy] = useState(false);
  const [mErr, setMErr] = useState<string | null>(null);
  const [mMsg, setMMsg] = useState<string | null>(null);

  async function sendCode() {
    if (!session) return;
    setMBusy(true);
    setMErr(null);
    setMMsg(null);
    try {
      const target = addr.trim().toLowerCase() || undefined;
      const r = await api.sendEmailCode(session.apiUrl, session.token, target);
      if (r.alreadyConfirmed) {
        setEmailState(true, em.email);
      } else {
        setCodeSent(true);
        if (r.email) setEmailState(false, r.email);
        setMMsg(`We sent a 6-digit code to ${r.email ?? em.email}. Check spam too.`);
      }
    } catch (e) {
      setMErr(e instanceof Error ? e.message : 'Could not send the code.');
    } finally {
      setMBusy(false);
    }
  }

  async function confirmCode() {
    if (!session) return;
    setMBusy(true);
    setMErr(null);
    try {
      await api.verifyEmail(session.apiUrl, session.token, code.trim());
      setEmailState(true, em.email);
      setCode('');
      setCodeSent(false);
      setMMsg('Your email is confirmed.');
    } catch (e) {
      setMErr(e instanceof Error ? e.message : 'That code did not work.');
    } finally {
      setMBusy(false);
    }
  }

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

  function askDelete() {
    if (!session || !delPw) return;
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your shop, all branches, all sales, products, customers and every cashier account. It cannot be undone, and any paid time left is lost.',
      [
        { text: 'Keep my account', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            setDelBusy(true);
            setDelErr(null);
            try {
              await api.deleteAccount(session.apiUrl, session.token, delPw);
              await logout();
            } catch (e) {
              setDelErr(e instanceof Error ? e.message : 'Could not delete the account.');
              setDelBusy(false);
            }
          },
        },
      ],
    );
  }

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Password and email" subtitle={session?.user.name} />
      <ScrollView contentContainerClassName="px-4 pb-24 gap-3" keyboardShouldPersistTaps="handled">
        {isOwner ? (
          <Card>
            <T weight="semibold">Your email</T>
            {em.confirmed ? (
              <T className="text-sm text-green-800 mt-1">{em.email} is confirmed. You can reset your password with it.</T>
            ) : (
              <>
                <T className="text-xs text-stone-500 mt-1">{em.email ? `${em.email} is not confirmed yet.` : 'No email yet.'} You need a confirmed email to reset a forgotten password.</T>
                <TI value={addr} onChangeText={setAddr} placeholder={em.email ? 'Change email (optional)' : 'you@gmail.com'} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} className={`${input} mt-3`} />
                <Button title={codeSent ? 'Send a new code' : 'Send me a code'} variant={codeSent ? 'secondary' : 'primary'} onPress={sendCode} loading={mBusy && !code} disabled={!em.email && !addr.trim()} className="mt-2" />
                {codeSent ? (
                  <>
                    <TI value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" keyboardType="number-pad" maxLength={6} className={`${input} mt-3`} />
                    <Button title="Confirm email" onPress={confirmCode} loading={mBusy && code.length === 6} disabled={code.length !== 6} className="mt-2" />
                  </>
                ) : null}
              </>
            )}
            {mMsg ? <T className="text-green-700 text-sm mt-2">{mMsg}</T> : null}
            {mErr ? <T className="text-red-700 text-sm mt-2">{mErr}</T> : null}
          </Card>
        ) : null}
        <Card>
          <T weight="semibold" className="mb-2">Change password</T>
          <PasswordField value={current} onChangeText={setCurrent} placeholder="Current password" />
          <PasswordField value={next} onChangeText={setNext} placeholder="New password" className="mt-2" />
          <PasswordField value={confirm} onChangeText={setConfirm} placeholder="Type the new password again" className="mt-2" />
          {confirm && confirm !== next ? <T className="text-xs text-amber-700 mt-1.5">The passwords do not match yet.</T> : null}
          <T className="text-xs text-stone-500 mt-1.5">At least 8 characters, with a letter and a number.</T>
          {error ? <T className="text-red-700 text-sm mt-3">{error}</T> : null}
          {done ? <T className="text-green-700 text-sm mt-3">Password changed.</T> : null}
          <Button title="Change password" onPress={save} loading={busy} disabled={!current || next.length < 8 || next !== confirm} className="mt-3" />
        </Card>
        {isOwner ? (
          <Card className="border-red-200">
            <T weight="semibold" className="text-red-800">Delete account</T>
            <T className="text-xs text-stone-500 mt-1">Permanently deletes your shop, all branches, sales and cashier accounts. This cannot be undone.</T>
            <PasswordField value={delPw} onChangeText={setDelPw} placeholder="Enter your password to confirm" className="mt-3" />
            {delErr ? <T className="text-red-700 text-sm mt-2">{delErr}</T> : null}
            <Button title="Delete my account" variant="danger" onPress={askDelete} loading={delBusy} disabled={!delPw} className="mt-3" />
          </Card>
        ) : null}
        <View style={{ height: kb }} />
      </ScrollView>
    </View>
  );
}

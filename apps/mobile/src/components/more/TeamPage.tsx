import { useCallback, useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, EmptyState, Pill, ScreenHeader, T } from '@/components/ui';
import { Pressable } from 'react-native';
import { api, BranchView, TeamMember } from '@/lib/api';
import { useKeyboardHeight } from '@/lib/keyboard';
import { useSession } from '@/lib/session';

const input = 'bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3 text-base font-poppins text-ink';

function makePassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz';
  let s = '';
  for (let i = 0; i < 5; i++) s += letters[Math.floor(Math.random() * letters.length)];
  return s + String(1000 + Math.floor(Math.random() * 9000));
}

/** Owner only: add the people who sell for you, reset a forgotten password, switch someone off. Needs internet. */
export default function TeamPage() {
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const kb = useKeyboardHeight();
  const [team, setTeam] = useState<TeamMember[] | null>(null);
  const [branches, setBranches] = useState<BranchView[]>([]);
  const [branchId, setBranchId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canAdd, setCanAdd] = useState<boolean | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState(makePassword());

  const load = useCallback(async () => {
    if (!session) return;
    try {
      setTeam((await api.team(session.apiUrl, session.token)).filter((u) => u.role === 'EMPLOYEE'));
      setBranches((await api.branches(session.apiUrl, session.token)).filter((b) => b.active));
      setError(null);
      api.subscriptionOverview(session.apiUrl, session.token).then((o) => setCanAdd(o.canAddStaff !== false)).catch(() => setCanAdd(true));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load. You need internet for this page.');
    }
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(fn: () => Promise<unknown>, done?: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      if (done) setNotice(done);
      await load();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That did not work.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (!session) return;
    const pw = password;
    const ok = await run(
      () => api.addCashier(session.apiUrl, session.token, { name: name.trim(), phone: phone.trim(), password: pw, branchId }),
      `Added ${name.trim()}. Tell them: phone ${phone.trim()}, password ${pw}. They can change it under More → Change password.`,
    );
    if (ok) {
      setName('');
      setPhone('');
      setPassword(makePassword());
    }
  }

  async function reset(u: TeamMember) {
    if (!session) return;
    const pw = makePassword();
    await run(() => api.updateCashier(session.apiUrl, session.token, u.id, { password: pw }), `New password for ${u.name}: ${pw}`);
  }

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Cashiers" subtitle="People who sell for you" />
      <ScrollView contentContainerClassName="px-4 pb-24 gap-2" keyboardShouldPersistTaps="handled">
        {canAdd === false ? (
          <Card>
            <T weight="semibold">Add cashiers</T>
            <T className="text-sm text-stone-600 mt-1">Cashiers are part of a paid plan. On the free trial you sell on your own. Open More, then Subscription, to pay and unlock them.</T>
          </Card>
        ) : (
          <Card>
            <T weight="semibold" className="mb-2">
              Add a cashier
            </T>
            <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor="#A8A29E" maxLength={60} className={input} />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Their phone number (07XX…)"
              placeholderTextColor="#A8A29E"
              keyboardType="phone-pad"
              className={`${input} mt-2`}
            />
            <TextInput value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor="#A8A29E" autoCapitalize="none" className={`${input} mt-2`} />
            <T className="text-xs text-stone-500 mt-1.5">At least 8 characters with a letter and a number. We made one for you; change it if you like.</T>
            {branches.length > 1 ? (
              <View className="mt-3">
                <T className="text-xs text-stone-500 mb-1.5">Works at</T>
                <View className="flex-row flex-wrap gap-2">
                  {branches.map((b) => (
                    <Pressable key={b.id} onPress={() => setBranchId(b.id)} className={`rounded-full border px-3.5 py-2 ${branchId === b.id ? 'bg-brand-600 border-brand-600' : 'bg-white border-stone-300'}`}>
                      <T className={`text-sm ${branchId === b.id ? 'text-white' : 'text-ink'}`}>{b.name}</T>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            <Button title="Add cashier" onPress={add} loading={busy} disabled={!name.trim() || phone.trim().length < 9 || password.length < 8} className="mt-3" />
          </Card>
        )}

        {notice ? (
          <View className="bg-green-50 border border-green-200 rounded-xl p-3">
            <T className="text-green-900 text-sm" selectable>
              {notice}
            </T>
          </View>
        ) : null}
        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3">
            <T className="text-red-800 text-sm">{error}</T>
          </View>
        ) : null}

        {team === null && !error ? <T className="text-stone-500 text-sm text-center mt-4">Loading…</T> : null}
        {team && team.length === 0 ? <EmptyState emoji="👥" title="No cashiers yet" hint="You can sell on your own, or add someone above." /> : null}

        {team?.map((u) => (
          <Card key={u.id}>
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-2">
                <T weight="semibold">{u.name}</T>
                <T className="text-xs text-stone-500">{u.phone}</T>
                {u.branchId && !branches.some((b) => b.id === u.branchId) ? (
                  <T className="text-xs text-amber-700 mt-1">Their branch was removed, so they cannot sign in. Pick another branch below.</T>
                ) : null}
                {branches.length > 1 || (u.branchId && !branches.some((b) => b.id === u.branchId)) ? (
                  <View className="flex-row flex-wrap gap-1.5 mt-2">
                    {branches.map((b) => (
                      <Pressable key={b.id} disabled={busy} onPress={() => run(() => api.updateCashier(session!.apiUrl, session!.token, u.id, { branchId: b.id }))} className={`rounded-full border px-3 py-1.5 ${u.branchId === b.id ? 'bg-brand-600 border-brand-600' : 'bg-white border-stone-300'}`}>
                        <T className={`text-xs ${u.branchId === b.id ? 'text-white' : 'text-ink'}`}>{b.name}</T>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
              <Pill label={u.active ? 'Active' : 'Switched off'} tone={u.active ? 'green' : 'gray'} />
            </View>
            <View className="flex-row gap-2 mt-3">
              <View className="flex-1">
                <Button title="New password" small variant="secondary" onPress={() => reset(u)} disabled={busy} />
              </View>
              <View className="flex-1">
                <Button
                  title={u.active ? 'Switch off' : 'Switch on'}
                  small
                  variant={u.active ? 'danger' : 'secondary'}
                  onPress={() => run(() => api.updateCashier(session!.apiUrl, session!.token, u.id, { active: !u.active }))}
                  disabled={busy}
                />
              </View>
            </View>
          </Card>
        ))}
        <View style={{ height: kb }} />
      </ScrollView>
    </View>
  );
}

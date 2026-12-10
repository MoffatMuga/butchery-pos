import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Pill, ScreenHeader, T } from '@/components/ui';
import { api, BranchView } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { useSession } from '@/lib/session';

const input = 'bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3 text-base font-poppins text-ink';

/** Owner only: the shop's locations. Sales are tagged with the branch of the cashier who made them. Needs internet. */
export default function BranchesPage() {
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const [list, setList] = useState<BranchView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [canAdd, setCanAdd] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    try {
      setList(await api.branches(session.apiUrl, session.token));
      setError(null);
      api.subscriptionOverview(session.apiUrl, session.token).then((o) => setCanAdd(o.canAddBranch !== false)).catch(() => setCanAdd(true));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load. You need internet for this page.');
    }
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(fn: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await fn();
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
    const ok = await run(() => api.addBranch(session.apiUrl, session.token, { name: name.trim(), location: location.trim() || undefined }));
    if (ok) {
      setName('');
      setLocation('');
    }
  }

  const active = list?.filter((b) => b.active).length ?? 0;

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Branches" subtitle={list ? `${active} active ${active === 1 ? 'branch' : 'branches'}` : 'Your shop locations'} />
      <ScrollView contentContainerClassName="px-4 pb-24 gap-2" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {canAdd === false ? (
          <Card>
            <T weight="semibold">Add more branches</T>
            <T className="text-sm text-stone-600 mt-1">Extra branches are part of a paid plan, so they are not available on the free trial. Open More, then Subscription, to pay and unlock them.</T>
          </Card>
        ) : (
          <Card>
            <T weight="semibold" className="mb-2">
              Add a branch
            </T>
            <TextInput value={name} onChangeText={setName} placeholder="Branch name, e.g. Kendu Bay" placeholderTextColor="#A8A29E" maxLength={60} className={input} />
            <TextInput value={location} onChangeText={setLocation} placeholder="Town or area (optional)" placeholderTextColor="#A8A29E" maxLength={80} className={`${input} mt-2`} />
            <T className="text-xs text-stone-500 mt-1.5">Extra branches are part of a paid plan. Your price depends on the number of active branches. See More, then Subscription.</T>
            <Button title="Add branch" onPress={add} loading={busy} disabled={name.trim().length < 2} className="mt-3" />
          </Card>
        )}

        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3">
            <T className="text-red-800 text-sm">{error}</T>
          </View>
        ) : null}
        {list === null && !error ? <T className="text-stone-500 text-sm text-center mt-4">Loading…</T> : null}

        {list?.map((b) => (
          <Card key={b.id}>
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-2">
                <T weight="semibold">{b.name}</T>
                <T className="text-xs text-stone-500">{b.location || 'No location'}</T>
              </View>
              <Pill label={b.active ? 'Active' : 'Removed'} tone={b.active ? 'green' : 'gray'} />
            </View>
            <View className="flex-row mt-3 gap-3">
              <View className="flex-1">
                <T className="text-xs text-stone-500">Sales, last 7 days</T>
                <T weight="bold">KES {formatMoney(Math.round(b.sales7d * 100))}</T>
              </View>
              <View className="flex-1">
                <T className="text-xs text-stone-500">Number of sales</T>
                <T weight="bold">{b.count7d}</T>
              </View>
              <View className="flex-1">
                <T className="text-xs text-stone-500">People</T>
                <T weight="bold">{b.people}</T>
              </View>
            </View>
            <Button
              title={b.active ? 'Remove branch' : 'Bring back'}
              small
              variant={b.active ? 'danger' : 'secondary'}
              className="mt-3"
              disabled={busy}
              onPress={() => {
                const go = () => run(() => api.updateBranch(session!.apiUrl, session!.token, b.id, { active: !b.active }));
                if (!b.active) return void go();
                Alert.alert(
                  `Remove ${b.name}?`,
                  'Cashiers at this branch will not be able to sign in until you move them to another branch. Its sales stay in your reports, and you can bring it back later.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => void go() },
                  ],
                );
              }}
            />
          </Card>
        ))}
        <T className="text-xs text-stone-500 mt-2">To put a cashier at a branch, open More, then Cashiers, and tap a branch under their name. Each branch has its own prices, stock, sales and statements. Pick a branch at the top of Sell, Stock, Items and prices, My sales or Statements.</T>
      </ScrollView>
    </View>
  );
}

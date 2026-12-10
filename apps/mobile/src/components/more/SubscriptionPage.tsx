import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Pill, ScreenHeader, T } from '@/components/ui';
import { api, SubscriptionOverview } from '@/lib/api';
import { useSession } from '@/lib/session';

const SUPPORT_PHONE = process.env.EXPO_PUBLIC_SUPPORT_PHONE ?? '';
const input = 'bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3 text-base font-poppins text-ink';
const kes = (n: number) => `KSh ${n.toLocaleString('en-KE')}`;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const STATUS = {
  PENDING: { label: 'Waiting to be confirmed', tone: 'amber' },
  CONFIRMED: { label: 'Confirmed', tone: 'green' },
  REJECTED: { label: 'Not accepted', tone: 'red' },
} as const;

/** Owner only: where the plan stands, what it costs, and a way to renew by paying with M-Pesa and sending the code. */
export default function SubscriptionPage() {
  const insets = useSafeAreaInsets();
  const { session, syncNow } = useSession();
  const [data, setData] = useState<SubscriptionOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [code, setCode] = useState('');

  const load = useCallback(async () => {
    if (!session) return;
    try {
      setData(await api.subscriptionOverview(session.apiUrl, session.token));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load. You need internet for this page.');
    }
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send() {
    if (!session || !data) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.requestSubscription(session.apiUrl, session.token, { period, mpesaCode: code.trim() });
      setCode('');
      setNotice('Thank you. We got your code and will confirm it shortly. Your plan is extended once it is confirmed.');
      await load();
      void syncNow();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send. Check the code and try again.');
    } finally {
      setBusy(false);
    }
  }

  const sub = data?.subscription;
  const pending = data?.requests.find((r) => r.status === 'PENDING');
  const plan = data ? (period === 'MONTHLY' ? data.monthly : data.yearly) : null;
  const stateText = !sub
    ? ''
    : sub.state === 'TRIAL'
      ? `Free trial, ${sub.daysLeft} day${sub.daysLeft === 1 ? '' : 's'} left (ends ${day(sub.endsAt)})`
      : sub.state === 'ACTIVE'
        ? `Active until ${day(sub.endsAt)} (${sub.daysLeft} day${sub.daysLeft === 1 ? '' : 's'} left)`
        : sub.state === 'GRACE'
          ? `Ended on ${day(sub.endsAt)}. Renew now to keep selling.`
          : sub.state === 'EXPIRED'
            ? `Ended on ${day(sub.endsAt)}. Selling is switched off until you renew.`
            : 'No limit on this account';

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Subscription" subtitle="Your plan and renewing" />
      <ScrollView contentContainerClassName="px-4 pb-24 gap-3" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3">
            <T className="text-red-800 text-sm">{error}</T>
          </View>
        ) : null}
        {notice ? (
          <View className="bg-green-50 border border-green-200 rounded-xl p-3">
            <T className="text-green-900 text-sm">{notice}</T>
          </View>
        ) : null}
        {!data && !error ? <T className="text-stone-500 text-sm text-center mt-4">Loading…</T> : null}

        {data && sub ? (
          <>
            <Card>
              <T className="text-xs text-stone-500">Your plan</T>
              <T weight="bold" className="text-base mt-0.5">
                {stateText}
              </T>
              <T className="text-xs text-stone-500 mt-1">
                {data.branches} active {data.branches === 1 ? 'branch' : 'branches'}. The price depends on the number of active branches.
              </T>
            </Card>

            {sub.state !== 'UNLIMITED' ? (
              <>
                <Card>
                  <T weight="semibold" className="mb-2">
                    Choose how long
                  </T>
                  <View className="flex-row gap-2">
                    <Pressable onPress={() => setPeriod('MONTHLY')} className={`flex-1 rounded-xl border p-3 ${period === 'MONTHLY' ? 'border-brand-600 bg-brand-50' : 'border-stone-300 bg-white'}`}>
                      <T weight="semibold">Monthly</T>
                      <T weight="bold" className="text-lg">
                        {kes(data.monthly.amount)}
                      </T>
                      <T className="text-xs text-stone-500">30 days</T>
                    </Pressable>
                    <Pressable onPress={() => setPeriod('YEARLY')} className={`flex-1 rounded-xl border p-3 ${period === 'YEARLY' ? 'border-brand-600 bg-brand-50' : 'border-stone-300 bg-white'}`}>
                      <T weight="semibold">Yearly</T>
                      <T weight="bold" className="text-lg">
                        {kes(data.yearly.amount)}
                      </T>
                      <T className="text-xs text-green-700">Pay 10 months, get 12</T>
                    </Pressable>
                  </View>
                  <T className="text-xs text-stone-500 mt-2">1 branch KSh 499, 2 branches KSh 799, 3 branches KSh 999 a month, then KSh 250 for each extra branch.</T>
                </Card>

                {pending ? (
                  <Card>
                    <View className="flex-row items-center justify-between">
                      <T weight="semibold">Payment sent</T>
                      <Pill label={STATUS.PENDING.label} tone={STATUS.PENDING.tone} />
                    </View>
                    <T className="text-sm mt-1">
                      {kes(pending.amount)} · code {pending.mpesaCode}
                    </T>
                    <T className="text-xs text-stone-500 mt-1">We will confirm it soon and your plan will be extended.</T>
                  </Card>
                ) : (
                  <Card>
                    <T weight="semibold" className="mb-1">
                      Pay with M-Pesa
                    </T>
                    {data.payTo ? (
                      <T className="text-sm">
                        Pay <T weight="bold">{plan ? kes(plan.amount) : ''}</T> to <T weight="bold">{data.payTo}</T>. Then type the M-Pesa code from the message you receive.
                      </T>
                    ) : (
                      <T className="text-sm">
                        Pay <T weight="bold">{plan ? kes(plan.amount) : ''}</T> by M-Pesa. {SUPPORT_PHONE ? `Ask ${SUPPORT_PHONE} for the number to pay to, then` : 'Ask support for the number to pay to, then'} type the M-Pesa code from the message you receive.
                      </T>
                    )}
                    <TextInput
                      value={code}
                      onChangeText={(v) => setCode(v.toUpperCase())}
                      placeholder="M-Pesa code, e.g. SLK4X2ABCD"
                      placeholderTextColor="#A8A29E"
                      autoCapitalize="characters"
                      autoCorrect={false}
                      maxLength={12}
                      className={`${input} mt-3`}
                    />
                    <Button title="I have paid" onPress={send} loading={busy} disabled={code.trim().length < 8} className="mt-3" />
                  </Card>
                )}
              </>
            ) : null}

            {data.requests.length > 0 ? (
              <Card>
                <T weight="semibold" className="mb-2">
                  Your payments
                </T>
                {data.requests.map((r) => (
                  <View key={r.id} className="flex-row items-center justify-between py-2 border-t border-stone-100">
                    <View className="flex-1 pr-2">
                      <T className="text-sm">
                        {kes(r.amount)} · {r.period === 'YEARLY' ? 'Yearly' : 'Monthly'}
                      </T>
                      <T className="text-xs text-stone-500">
                        {day(r.createdAt)} · {r.mpesaCode}
                      </T>
                    </View>
                    <Pill label={STATUS[r.status].label} tone={STATUS[r.status].tone} />
                  </View>
                ))}
              </Card>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

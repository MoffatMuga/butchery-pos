import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LineChart from '@/components/LineChart';
import BranchBar from '@/components/BranchBar';
import { Card, EmptyState, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { api, ApiError, DailyStatsResponse } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';

type Metric = 'revenue' | 'salesCount' | 'soldKg';
const METRICS: { key: Metric; label: string }[] = [
  { key: 'revenue', label: 'Sales (KES)' },
  { key: 'salesCount', label: 'No. of sales' },
  { key: 'soldKg', label: 'Kg sold' },
];
const RANGES = [7, 30, 90];

const kes = (n: number) => `KES ${Math.round(n).toLocaleString('en-KE')}`;
const kg = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString('en-KE')} kg`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function short(date: string) {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export default function Sales() {
  const { c } = useTheme();
  const { session, sync, branchSel } = useSession();
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState<Metric>('revenue');
  const [data, setData] = useState<DailyStatsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  const load = useCallback(
    async (d: number) => {
      if (!session) return;
      setLoading(true);
      try {
        setData(await api.dailyStats(session.apiUrl, session.token, d, branchSel));
        setError(null);
        setSelected(null);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Could not load your sales.');
      } finally {
        setLoading(false);
      }
    },
    [session, branchSel],
  );

  useFocusEffect(
    useCallback(() => {
      load(days);
    }, [load, days]),
  );

  const points = useMemo(() => (data ? data.daily.map((r) => ({ label: short(r.date), value: r[metric] })) : []), [data, metric]);
  const fmt = metric === 'revenue' ? kes : metric === 'soldKg' ? kg : (n: number) => `${Math.round(n)} ${Math.round(n) === 1 ? 'sale' : 'sales'}`;
  const empty = !!data && data.totals.salesCount === 0;
  const row = data && selected != null ? data.daily[selected] : null;

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="My sales" subtitle={session?.businessName} right={<SyncBadge />} />
      <BranchBar />
      <ScrollView
        contentContainerClassName="px-4 pb-10 gap-3"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(days)} tintColor={c.brand} />}
      >
        <View className="flex-row gap-2">
          {RANGES.map((r) => (
            <Pressable
              key={r}
              onPress={() => setDays(r)}
              className={`rounded-full px-4 py-1.5 ${days === r ? 'bg-brand-600' : 'bg-surface border border-stone-200'}`}
            >
              <T weight="medium" className={`text-xs ${days === r ? 'text-white' : 'text-stone-600'}`}>
                {r} days
              </T>
            </Pressable>
          ))}
        </View>

        {error ? (
          <Card className="border-red-200 bg-red-50">
            <T className="text-sm text-red-800">{error}</T>
            <T className="mt-1 text-xs text-red-800">Sales graphs need the internet. Pull down to try again.</T>
          </Card>
        ) : null}

        {data ? (
          <>
            <View className="flex-row gap-3">
              <Card className="flex-1 bg-brand-600 border-brand-600">
                <T className="text-xs text-brand-100">Sales, last {data.days} days</T>
                <T weight="bold" className="mt-1 text-xl text-white">
                  {kes(data.totals.revenue)}
                </T>
              </Card>
              <Card className="flex-1">
                <T className="text-xs text-stone-500">Number of sales</T>
                <T weight="bold" className="mt-1 text-xl">
                  {data.totals.salesCount}
                </T>
              </Card>
            </View>
            <View className="flex-row gap-3">
              <Card className="flex-1">
                <T className="text-xs text-stone-500">Kg sold</T>
                <T weight="bold" className="mt-1 text-lg">
                  {kg(data.totals.soldKg)}
                </T>
              </Card>
              <Card className="flex-1">
                <T className="text-xs text-stone-500">Best day</T>
                <T weight="bold" className="mt-1 text-lg">
                  {data.totals.bestDay ? kes(data.totals.bestDay.revenue) : '—'}
                </T>
                {data.totals.bestDay ? <T className="text-xs text-stone-500">{short(data.totals.bestDay.date)}</T> : null}
              </Card>
            </View>

            <Card>
              <View className="mb-3 flex-row flex-wrap gap-1.5">
                {METRICS.map((m) => (
                  <Pressable
                    key={m.key}
                    onPress={() => setMetric(m.key)}
                    className={`rounded-full px-3 py-1 ${metric === m.key ? 'bg-brand-600' : 'bg-stone-100'}`}
                  >
                    <T weight="medium" className={`text-xs ${metric === m.key ? 'text-white' : 'text-stone-600'}`}>
                      {m.label}
                    </T>
                  </Pressable>
                ))}
              </View>

              <View className="mb-1 min-h-[40px]">
                {row ? (
                  <>
                    <T weight="semibold" className="text-sm">
                      {short(row.date)} · {fmt(row[metric])}
                    </T>
                    <T className="text-xs text-stone-500">
                      {row.salesCount} {row.salesCount === 1 ? 'sale' : 'sales'} · {kes(row.revenue)} · {kg(row.soldKg)}
                    </T>
                  </>
                ) : (
                  <T className="text-xs text-stone-500">{empty ? 'No sales in this period yet.' : 'Touch the graph to see a day.'}</T>
                )}
              </View>

              <LineChart data={points} selected={selected} onSelect={setSelected} />
            </Card>

            {data.topProducts.length > 0 ? (
              <Card>
                <T weight="semibold" className="mb-2 text-base">
                  Best sellers
                </T>
                {data.topProducts.slice(0, 5).map((p) => (
                  <View key={p.productId} className="flex-row items-center justify-between py-1.5">
                    <View className="flex-1 pr-2">
                      <T weight="medium" className="text-sm">
                        {p.name}
                      </T>
                      <T className="text-xs text-stone-500">{kg(p.soldKg)}</T>
                    </View>
                    <T weight="semibold" className="text-sm">
                      {kes(p.revenue)}
                    </T>
                  </View>
                ))}
              </Card>
            ) : null}

            <T className="text-center text-xs text-stone-400">
              Shows sales that have reached the server. Sales still waiting on a phone to upload appear once it syncs.
            </T>
          </>
        ) : !error ? (
          <EmptyState emoji="📈" title="Loading your sales…" />
        ) : null}
      </ScrollView>
    </View>
  );
}

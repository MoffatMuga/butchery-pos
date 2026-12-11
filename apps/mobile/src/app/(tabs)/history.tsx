import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, EmptyState, Pill, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { listSales, SaleRow } from '@/lib/db';
import { formatMoney } from '@/lib/money';
import { formatDateTime, PAYMENT_LABEL } from '@/lib/receipt';
import { useSession } from '@/lib/session';
import { useTheme } from '@/lib/theme';

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

export default function History() {
  const { c } = useTheme();
  const { dataVersion, syncNow, sync } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [sales, setSales] = useState<SaleRow[]>([]);

  const load = useCallback(async () => setSales(await listSales(200)), []);
  // Reload whenever this tab comes into view or a sync changes the data
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, dataVersion]),
  );

  const today = sales.filter((s) => isToday(s.createdAt));
  const todayTotal = today.reduce((sum, s) => sum + s.totalCents, 0);

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Sales history" subtitle="Saved on this phone" right={<SyncBadge />} />

      <FlatList
        data={sales}
        keyExtractor={(s) => s.id}
        contentContainerClassName="px-4 pb-8 gap-2"
        refreshControl={<RefreshControl refreshing={sync.syncing} onRefresh={syncNow} tintColor={c.brand} />}
        ListHeaderComponent={
          <Card className="mb-2 bg-brand-600 border-brand-600">
            <T className="text-brand-100 text-xs">Today on this phone</T>
            <T weight="bold" className="text-white text-3xl">
              KES {formatMoney(todayTotal)}
            </T>
            <T className="text-brand-100 text-xs">
              {today.length} {today.length === 1 ? 'sale' : 'sales'}
            </T>
          </Card>
        }
        ListEmptyComponent={<EmptyState emoji="🧾" title="No sales yet" hint="Completed sales show up here, even without internet." />}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: item.id } })}>
            <Card className="flex-row items-center">
              <View className="flex-1">
                <T weight="semibold">{item.receiptNo}</T>
                <T className="text-xs text-stone-500">
                  {formatDateTime(item.createdAt)} · {PAYMENT_LABEL[item.paymentMethod]}{item.customerName ? ` (${item.customerName})` : ''}
                </T>
                {item.status === 'REJECTED' && item.error ? (
                  <T className="text-xs text-red-700 mt-1" numberOfLines={2}>
                    {item.error}
                  </T>
                ) : null}
              </View>
              <View className="items-end gap-1">
                <T weight="bold">{formatMoney(item.totalCents)}</T>
                <Pill
                  label={item.status === 'SYNCED' ? 'Uploaded' : item.status === 'PENDING' ? 'Waiting' : 'Needs attention'}
                  tone={item.status === 'SYNCED' ? 'green' : item.status === 'PENDING' ? 'amber' : 'red'}
                />
              </View>
            </Card>
          </Pressable>
        )}
      />
    </View>
  );
}

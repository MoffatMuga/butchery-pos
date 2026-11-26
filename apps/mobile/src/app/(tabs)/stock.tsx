import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, EmptyState, Pill, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { listProducts, LocalProduct } from '@/lib/db';
import { formatKg, formatMoney } from '@/lib/money';
import { formatDateTime } from '@/lib/receipt';
import { useSession } from '@/lib/session';

const LOW_G = 5000;

export default function Stock() {
  const { dataVersion, syncNow, sync } = useSession();
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState<LocalProduct[]>([]);

  useFocusEffect(
    useCallback(() => {
      listProducts({ activeOnly: false }).then(setProducts);
    }, [dataVersion]),
  );

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title="Stock left"
        subtitle={sync.lastSyncAt ? `Server figures as of ${formatDateTime(sync.lastSyncAt)}` : 'Not synced yet'}
        right={<SyncBadge />}
      />
      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        contentContainerClassName="px-4 pb-8 gap-2"
        refreshControl={<RefreshControl refreshing={sync.syncing} onRefresh={syncNow} tintColor="#B42318" />}
        ListHeaderComponent={
          <T className="text-xs text-stone-500 mb-2">
            Includes sales on this phone that have not uploaded yet. Owners add or correct stock on the web dashboard.
          </T>
        }
        ListEmptyComponent={<EmptyState emoji="📦" title="No stock information yet" hint="Connect to the internet and pull down to refresh." />}
        renderItem={({ item }) => {
          const empty = item.remainingG <= 0;
          const low = !empty && item.remainingG < LOW_G;
          return (
            <Card className="flex-row items-center">
              <View className="flex-1">
                <T weight="semibold" className="text-base">
                  {item.name}
                </T>
                <T className="text-xs text-stone-500">
                  KES {formatMoney(item.priceCents)} per kg{item.active ? '' : ' · hidden from sales'}
                </T>
              </View>
              <View className="items-end gap-1">
                <T weight="bold" className={`text-2xl ${empty ? 'text-red-700' : low ? 'text-amber-700' : 'text-ink'}`}>
                  {formatKg(item.remainingG)} kg
                </T>
                {empty ? <Pill label="Out / check stock" tone="red" /> : low ? <Pill label="Running low" tone="amber" /> : null}
              </View>
            </Card>
          );
        }}
      />
    </View>
  );
}

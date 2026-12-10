import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BranchBar from '@/components/BranchBar';
import { Button, Card, EmptyState, Pill, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { api } from '@/lib/api';
import { listProducts, LocalProduct } from '@/lib/db';
import { formatKg, formatMoney, formatQty } from '@/lib/money';
import { formatDateTime } from '@/lib/receipt';
import { useSellByCount } from '@/lib/shop';
import { useSession } from '@/lib/session';

const LOW_G = 5000;

export default function Stock() {
  const { dataVersion, syncNow, sync, session, branchSel, sellBranch } = useSession();
  const isOwner = session?.user.role === 'OWNER';
  const workingId = branchSel ?? sellBranch?.id ?? null;
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState<LocalProduct[]>([]);
  const [open, setOpen] = useState<{ id: string; mode: 'RESTOCK' | 'WASTAGE' | 'COUNT' } | null>(null);
  const byCount = useSellByCount();
  const [kg, setKg] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(p: LocalProduct) {
    if (!session || !open) return;
    const n = Number(kg);
    setBusy(true);
    setMsg(null);
    try {
      if (open.mode === 'COUNT') await api.countStock(session.apiUrl, session.token, { productId: p.id, countedKg: n, ...(workingId ? { branchId: workingId } : {}), ...(note.trim() ? { note: note.trim() } : {}) });
      else await api.addStockMovement(session.apiUrl, session.token, { productId: p.id, type: open.mode, kg: n, ...(workingId ? { branchId: workingId } : {}), ...(note.trim() ? { note: note.trim() } : {}) });
      setOpen(null);
      setKg('');
      setNote('');
      setMsg({ ok: true, text: `Saved for ${p.name}.` });
      await syncNow();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not save. You need internet for this.' });
    } finally {
      setBusy(false);
    }
  }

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
      <BranchBar noAll />
      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        contentContainerClassName="px-4 pb-8 gap-2"
        refreshControl={<RefreshControl refreshing={sync.syncing} onRefresh={syncNow} tintColor="#B42318" />}
        extraData={[open, kg, note, busy, msg]}
        ListHeaderComponent={
          <>
          {msg ? (
            <View className={`rounded-xl border p-3 mb-2 ${msg.ok ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
              <T className={`text-sm ${msg.ok ? 'text-green-900' : 'text-red-800'}`}>{msg.text}</T>
            </View>
          ) : null}
          <T className="text-xs text-stone-500 mb-2">
            Includes sales on this phone that have not uploaded yet. Owners add stock, record spoilt goods and count what is on the shelf here (needs internet).
          </T>
          </>
        }
        ListEmptyComponent={<EmptyState emoji="📦" title="No stock information yet" hint="Connect to the internet and pull down to refresh." />}
        renderItem={({ item }) => {
          const empty = item.remainingG <= 0;
          const low = !empty && item.remainingG < LOW_G;
          return (
            <Card>
            <View className="flex-row items-center">
              <View className="flex-1">
                <T weight="semibold" className="text-base">
                  {item.name}
                </T>
                <T className="text-xs text-stone-500">
                  KES {formatMoney(item.priceCents)} {byCount ? 'each' : 'per kg'}{item.active ? '' : ' · hidden from sales'}
                </T>
              </View>
              <View className="items-end gap-1">
                <T weight="bold" className={`text-2xl ${empty ? 'text-red-700' : low ? 'text-amber-700' : 'text-ink'}`}>
                  {formatQty(item.remainingG, byCount)} {byCount ? '' : 'kg'}
                </T>
                {empty ? <Pill label="Out / check stock" tone="red" /> : low ? <Pill label="Running low" tone="amber" /> : null}
              </View>
            </View>
              {isOwner ? (
                open?.id === item.id ? (
                  <View className="mt-3">
                    <T weight="semibold" className="text-sm mb-1.5">
                      {byCount ? (open.mode === 'RESTOCK' ? 'Cylinders received' : open.mode === 'WASTAGE' ? 'Cylinders damaged or lost' : 'Cylinders in stock right now') : open.mode === 'RESTOCK' ? 'Kg received' : open.mode === 'WASTAGE' ? 'Kg spoilt or lost' : 'Kg on the shelf right now'}
                    </T>
                    <TextInput value={kg} onChangeText={setKg} keyboardType="decimal-pad" placeholder="0.000" placeholderTextColor="#A8A29E" autoFocus className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3 text-base font-poppins text-ink" />
                    <TextInput
                      value={note}
                      onChangeText={setNote}
                      placeholder={open.mode === 'WASTAGE' ? 'Reason, e.g. spoilt, dropped' : 'Note (optional)'}
                      placeholderTextColor="#A8A29E"
                      className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3 text-base font-poppins text-ink mt-2"
                    />
                    <View className="flex-row gap-2 mt-2">
                      <View className="flex-1">
                        <Button title="Save" small onPress={() => submit(item)} loading={busy} disabled={!(Number(kg) > 0) && !(open.mode === 'COUNT' && kg !== '' && Number(kg) >= 0)} />
                      </View>
                      <View className="flex-1">
                        <Button title="Cancel" small variant="secondary" onPress={() => setOpen(null)} />
                      </View>
                    </View>
                  </View>
                ) : (
                  <View className="flex-row gap-2 mt-3">
                    {([['RESTOCK', 'Add stock'], ['WASTAGE', 'Spoilt'], ['COUNT', 'Count']] as const).map(([mode, label]) => (
                      <View key={mode} className="flex-1">
                        <Button
                          title={label}
                          small
                          variant="secondary"
                          onPress={() => {
                            setOpen({ id: item.id, mode });
                            setKg('');
                            setNote('');
                            setMsg(null);
                          }}
                        />
                      </View>
                    ))}
                  </View>
                )
              ) : null}
            </Card>
          );
        }}
      />
    </View>
  );
}

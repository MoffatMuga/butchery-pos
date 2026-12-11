import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BranchBar from '@/components/BranchBar';
import { Button, Card, EmptyState, Pill, ScreenHeader, T } from '@/components/ui';
import { api, ManagedProduct } from '@/lib/api';
import { useSession } from '@/lib/session';
import { itemNameHint, useSellByCount, useShopType } from '@/lib/shop';
import { useKeyboardHeight } from '@/lib/keyboard';
import { gasName, normalizeSize, splitGas } from '@/lib/gas';
import TI from '@/components/TI';

const input = 'bg-surface border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3 text-base font-poppins text-ink';

/** Owner only: what the shop sells and the price per kg (per cylinder for gas). Cashiers can only sell what is listed here. Needs internet. */
export default function ProductsPage() {
  const insets = useSafeAreaInsets();
  const { session, syncNow, branchSel, branches } = useSession();
  const byCount = useSellByCount();
  const shopType = useShopType();
  const kb = useKeyboardHeight();
  const per = byCount ? 'cylinder' : 'kg';
  const [items, setItems] = useState<ManagedProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  // gas: one brand with a price for each size
  const [brand, setBrand] = useState('');
  const [p6, setP6] = useState('');
  const [p13, setP13] = useState('');
  const [otherSize, setOtherSize] = useState('');
  const [otherPrice, setOtherPrice] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');

  const load = useCallback(async () => {
    if (!session) return;
    try {
      setItems(await api.products(session.apiUrl, session.token, branchSel));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load. You need internet for this page.');
    }
  }, [session, branchSel]);

  useEffect(() => {
    void load();
  }, [load]);

  function confirmDelete(p: { id: string; name: string }) {
    Alert.alert(`Delete ${p.name}?`, 'It will be removed from your items and from stock. Past sales and receipts are not changed.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void run(() => api.deleteProduct(session!.apiUrl, session!.token, p.id)) },
    ]);
  }

  async function run(fn: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
      void syncNow(); // so the till has the new price straight away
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
    const ok = await run(() => api.addProduct(session.apiUrl, session.token, { name: name.trim(), pricePerKg: Number(price) }));
    if (ok) {
      setName('');
      setPrice('');
    }
  }

  async function addGas() {
    if (!session) return;
    const rows = [
      { size: '6kg', price: p6 },
      { size: '13kg', price: p13 },
      { size: normalizeSize(otherSize), price: otherPrice },
    ].filter((x) => x.size && Number(x.price) > 0);
    const ok = await run(async () => {
      for (const x of rows) await api.addProduct(session.apiUrl, session.token, { name: gasName(brand, x.size), pricePerKg: Number(x.price) });
    });
    if (ok) {
      setBrand('');
      setP6('');
      setP13('');
      setOtherSize('');
      setOtherPrice('');
    }
  }

  async function savePrice(id: string) {
    if (!session) return;
    const ok = await run(() => (branchSel ? api.setBranchPrice(session.apiUrl, session.token, id, branchSel, Number(editPrice)) : api.updateProduct(session.apiUrl, session.token, id, { pricePerKg: Number(editPrice) })));
    if (ok) setEditId(null);
  }

  const validAdd = name.trim().length > 0 && Number(price) > 0;
  const validGas = brand.trim().length > 0 && (Number(p6) > 0 || Number(p13) > 0 || (normalizeSize(otherSize) !== '' && Number(otherPrice) > 0));

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Items and prices" subtitle={branchSel && branches.length > 1 ? `Prices for ${branches.find((b) => b.id === branchSel)?.name ?? 'this branch'} only` : 'Cashiers can only sell what is listed here'} />
      <BranchBar />
      <ScrollView contentContainerClassName="px-4 pb-24 gap-2" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {byCount ? (
          <Card>
            <T weight="semibold" className="mb-1">Add a gas type</T>
            <T className="text-xs text-stone-500 mb-2">Type the brand, then the price of each cylinder size you sell. To add a size later, use the same brand name.</T>
            <TI value={brand} onChangeText={setBrand} placeholder="Gas type, e.g. Total, Afrigas, K-Gas" maxLength={25} className={input} />
            <View className="flex-row gap-2 mt-2">
              <TI value={p6} onChangeText={setP6} placeholder="6kg price" keyboardType="decimal-pad" className={`${input} flex-1`} />
              <TI value={p13} onChangeText={setP13} placeholder="13kg price" keyboardType="decimal-pad" className={`${input} flex-1`} />
            </View>
            <View className="flex-row gap-2 mt-2">
              <TI value={otherSize} onChangeText={setOtherSize} placeholder="Other size, e.g. 3 or 22.5" keyboardType="decimal-pad" className={`${input} flex-1`} />
              <TI value={otherPrice} onChangeText={setOtherPrice} placeholder="Its price" keyboardType="decimal-pad" className={`${input} flex-1`} />
            </View>
            <Button title="Add gas type" onPress={addGas} loading={busy} disabled={!validGas} className="mt-3" />
          </Card>
        ) : (
        <Card>
          <T weight="semibold" className="mb-2">
            Add an item
          </T>
          <TI value={name} onChangeText={setName} placeholder={itemNameHint(shopType)} maxLength={40} className={input} />
          <TI
            value={price}
            onChangeText={setPrice}
            placeholder={`Price per ${per} (KES)`}
            keyboardType="decimal-pad"
            className={`${input} mt-2`}
          />
          <Button title="Add item" onPress={add} loading={busy} disabled={!validAdd} className="mt-3" />
        </Card>
        )}

        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3">
            <T className="text-red-800 text-sm">{error}</T>
          </View>
        ) : null}

        {items === null && !error ? <T className="text-stone-500 text-sm text-center mt-4">Loading…</T> : null}
        {items && items.length === 0 ? <EmptyState emoji="🥩" title="No items yet" hint="Add your first item above." /> : null}

        {items?.map((p) => {
          const editing = editId === p.id;
          return (
            <Card key={p.id}>
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-2">
                  <T weight="semibold">{p.name}</T>
                  <T className="text-xs text-stone-500">{p.priceSet ? `KES ${Number(p.pricePerKg).toLocaleString()} per ${per}${p.branchPrice ? ` · branch price (normal KES ${Number(p.defaultPrice).toLocaleString()})` : ''}` : 'Set a price to start selling'}</T>
                </View>
                {!p.priceSet ? <Pill label="Needs price" tone="amber" /> : p.active ? <Pill label="On sale" tone="green" /> : <Pill label="Hidden" tone="gray" />}
              </View>
              {editing ? (
                <View className="mt-3">
                  <TI
                    value={editPrice}
                    onChangeText={setEditPrice}
                    placeholder={`New price per ${per}`}
                    keyboardType="decimal-pad"
                    autoFocus
                    className={input}
                  />
                  <View className="flex-row gap-2 mt-2">
                    <View className="flex-1">
                      <Button title="Save" small onPress={() => savePrice(p.id)} loading={busy} disabled={!(Number(editPrice) > 0)} />
                    </View>
                    <View className="flex-1">
                      <Button title="Cancel" small variant="secondary" onPress={() => setEditId(null)} />
                    </View>
                  </View>
                </View>
              ) : (
                <View className="flex-row gap-2 mt-3">
                  <View className="flex-1">
                    <Button
                      title={p.priceSet ? 'Change price' : 'Set price'}
                      small
                      variant="secondary"
                      onPress={() => {
                        setEditId(p.id);
                        setEditPrice(p.priceSet ? String(Number(p.pricePerKg)) : '');
                      }}
                    />
                  </View>
                  {branchSel && p.branchPrice ? (
                    <View className="flex-1">
                      <Button title="Use normal price" small variant="secondary" onPress={() => run(() => api.clearBranchPrice(session!.apiUrl, session!.token, p.id, branchSel))} disabled={busy} />
                    </View>
                  ) : null}
                  <View className="flex-1">
                    <Button title="Delete" small variant="danger" onPress={() => confirmDelete(p)} disabled={busy} />
                  </View>
                  {p.priceSet ? (
                    <View className="flex-1">
                      <Button
                        title={p.active ? 'Hide' : 'Show'}
                        small
                        variant="secondary"
                        onPress={() => run(() => api.updateProduct(session!.apiUrl, session!.token, p.id, { active: !p.active }))}
                        disabled={busy}
                      />
                    </View>
                  ) : null}
                </View>
              )}
            </Card>
          );
        })}
        <T className="text-xs text-stone-500 mt-2 px-1">A price change applies to new sales only. Receipts already printed keep the price they were sold at.</T>
        <View style={{ height: kb }} />
      </ScrollView>
    </View>
  );
}

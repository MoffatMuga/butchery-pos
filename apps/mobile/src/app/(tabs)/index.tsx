import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';
import { Button, Card, EmptyState, Pill, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { useSession } from '@/lib/session';
import { CartLine, createSale, listProducts, LocalProduct } from '@/lib/db';
import { amountCents, formatKg, formatMoney, parseKgToGrams, sumCents } from '@/lib/money';
import { SimulatedScale } from '@/lib/scale';
import { useScale } from '@/lib/useScale';
import { getPrinter } from '@/lib/printer';

type Payment = 'CASH' | 'MPESA_MANUAL';

export default function Sell() {
  const { session, dataVersion, bumpData, refreshCounts, syncNow } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { scale, reading } = useScale();

  const [products, setProducts] = useState<LocalProduct[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [payment, setPayment] = useState<Payment>('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [typedKg, setTypedKg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setProducts(await listProducts({ activeOnly: true }));
  }, []);
  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const selected = useMemo(() => products.find((p) => p.id === selectedId) ?? null, [products, selectedId]);

  // Stock left on the shelf after what is already in this cart (never blocks a sale, just warns)
  const inCartG = selected ? sumCents(cart.filter((l) => l.productId === selected.id).map((l) => l.grams)) : 0;
  const leftAfterG = selected ? selected.remainingG - inCartG - reading.grams : 0;

  const lineAmount = selected ? amountCents(reading.grams, selected.priceCents) : 0;
  const total = sumCents(cart.map((l) => amountCents(l.grams, l.pricePerKgCents)));
  const canAdd = !!selected && reading.grams > 0 && reading.stable;

  function addToCart() {
    if (!selected || !canAdd) return;
    setCart((c) => {
      // Same item at the same price: merge into one line, like a real till
      const i = c.findIndex((l) => l.productId === selected.id && l.pricePerKgCents === selected.priceCents);
      if (i >= 0) {
        const next = [...c];
        next[i] = { ...next[i], grams: next[i].grams + reading.grams };
        return next;
      }
      return [
        ...c,
        { productId: selected.id, productName: selected.name, grams: reading.grams, pricePerKgCents: selected.priceCents },
      ];
    });
    scale.tare(); // meat off the scale, ready for the next cut
    setTypedKg('');
  }

  function removeLine(index: number) {
    setCart((c) => c.filter((_, i) => i !== index));
  }

  function setTyped() {
    const g = parseKgToGrams(typedKg);
    if (g === null || g <= 0) {
      Alert.alert('Enter a weight', 'Type the weight in kg, for example 1.25');
      return;
    }
    if (scale instanceof SimulatedScale) scale.setGrams(g);
  }

  async function completeSale() {
    if (!session || cart.length === 0 || busy) return;
    setBusy(true);
    try {
      const sale = await createSale({
        id: Crypto.randomUUID(),
        deviceCode: session.deviceCode,
        businessName: session.businessName,
        cashierName: session.user.name,
        paymentMethod: payment,
        paymentRef: payment === 'MPESA_MANUAL' ? paymentRef : undefined,
        lines: cart,
      });
      // The sale is already safely saved on the phone. Printing is the last step.
      try {
        await getPrinter().print(sale);
      } catch {
        // A printer problem must never lose or block a sale: the receipt can be reprinted from History.
        Alert.alert('Printer problem', 'The sale is saved. You can reprint the receipt from History.');
      }
      setCart([]);
      setPaymentRef('');
      setPayment('CASH');
      setSelectedId(null);
      bumpData();
      await refreshCounts();
      syncNow(); // try to upload straight away; if offline it simply waits in the queue
      router.push({ pathname: '/receipt/[id]', params: { id: sale.id, fresh: '1' } });
    } catch (e) {
      Alert.alert('Could not save the sale', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!session) return null;

  return (
    <KeyboardAvoidingView className="flex-1 bg-paper" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top }}>
        <ScreenHeader title={session.businessName} subtitle={`${session.user.name} · ${session.deviceCode}`} right={<SyncBadge />} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="px-4 pb-8 gap-4">
        {/* 1. choose the item */}
        <View>
          <T weight="semibold" className="text-sm text-stone-600 mb-2">
            1. Choose item
          </T>
          {products.length === 0 ? (
            <Card>
              <EmptyState
                emoji="📦"
                title="No products yet"
                hint="Ask the owner to add products on the web dashboard, then tap the sync badge above."
              />
            </Card>
          ) : (
            <View className="flex-row flex-wrap gap-2">
              {products.map((p) => {
                const on = p.id === selectedId;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => setSelectedId(p.id)}
                    className={`rounded-xl px-3.5 py-2.5 border ${on ? 'bg-brand-600 border-brand-600' : 'bg-white border-stone-300'}`}
                  >
                    <T weight="semibold" className={`text-base ${on ? 'text-white' : 'text-ink'}`}>
                      {p.name}
                    </T>
                    <T className={`text-xs ${on ? 'text-brand-100' : 'text-stone-500'}`}>
                      {formatMoney(p.priceCents)}/kg · {formatKg(p.remainingG)} kg left
                    </T>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* 2. weigh */}
        <View>
          <T weight="semibold" className="text-sm text-stone-600 mb-2">
            2. Weigh
          </T>
          <Card>
            <View className="flex-row items-center justify-between">
              <T className="text-xs text-stone-500">{scale.name}</T>
              <Pill label={reading.stable ? 'STABLE' : 'WEIGHING…'} tone={reading.stable ? 'green' : 'amber'} />
            </View>

            <View className="flex-row items-baseline justify-center my-3">
              <T weight="bold" className="text-6xl">
                {formatKg(reading.grams)}
              </T>
              <T weight="medium" className="text-2xl text-stone-500 ml-2">
                kg
              </T>
            </View>

            {selected && reading.grams > 0 ? (
              <View className="items-center mb-3">
                <T className="text-sm text-stone-500">
                  {formatMoney(selected.priceCents)} per kg
                </T>
                <T weight="bold" className="text-2xl text-brand-700">
                  KES {formatMoney(lineAmount)}
                </T>
                {leftAfterG < 0 ? (
                  <T className="text-xs text-amber-700 mt-1">
                    Heads up: only {formatKg(Math.max(0, selected.remainingG - inCartG))} kg recorded in stock.
                  </T>
                ) : null}
              </View>
            ) : (
              <T className="text-center text-sm text-stone-400 mb-3">
                {selected ? 'Put the meat on the scale' : 'Choose an item first'}
              </T>
            )}

            {scale.simulated && scale instanceof SimulatedScale ? (
              <View className="border-t border-dashed border-stone-300 pt-3">
                <T className="text-xs text-stone-500 mb-2">Demo controls (no real scale connected)</T>
                <View className="flex-row gap-2 mb-2">
                  {[100, 250, 500, 1000].map((g) => (
                    <Pressable
                      key={g}
                      onPress={() => scale.addGrams(g)}
                      className="flex-1 bg-stone-100 active:bg-stone-200 rounded-lg py-2.5 items-center"
                    >
                      <T weight="semibold" className="text-sm">
                        +{g >= 1000 ? `${g / 1000} kg` : `${g} g`}
                      </T>
                    </Pressable>
                  ))}
                </View>
                <View className="flex-row gap-2">
                  <TextInput
                    value={typedKg}
                    onChangeText={setTypedKg}
                    placeholder="Type kg, e.g. 1.25"
                    placeholderTextColor="#A8A29E"
                    keyboardType="decimal-pad"
                    className="flex-1 bg-white border border-stone-300 rounded-lg px-3 py-2.5 font-poppins text-ink"
                  />
                  <Button title="Set" variant="secondary" small onPress={setTyped} />
                  <Button title="Tare" variant="secondary" small onPress={() => { scale.tare(); setTypedKg(''); }} />
                </View>
              </View>
            ) : null}

            <Button
              title={canAdd ? `Add ${formatKg(reading.grams)} kg to cart` : 'Add to cart'}
              onPress={addToCart}
              disabled={!canAdd}
              className="mt-4"
            />
          </Card>
        </View>

        {/* 3. cart and pay */}
        <View>
          <T weight="semibold" className="text-sm text-stone-600 mb-2">
            3. Cart & payment
          </T>
          <Card>
            {cart.length === 0 ? (
              <T className="text-sm text-stone-400 text-center py-2">Nothing in the cart yet</T>
            ) : (
              <View className="gap-3">
                {cart.map((l, i) => (
                  <View key={`${l.productId}-${l.pricePerKgCents}`} className="flex-row items-center">
                    <View className="flex-1">
                      <T weight="semibold">{l.productName}</T>
                      <T className="text-xs text-stone-500">
                        {formatKg(l.grams)} kg × {formatMoney(l.pricePerKgCents)}
                      </T>
                    </View>
                    <T weight="semibold" className="mr-3">
                      {formatMoney(amountCents(l.grams, l.pricePerKgCents))}
                    </T>
                    <Pressable onPress={() => removeLine(i)} hitSlop={10} className="w-8 h-8 rounded-full bg-stone-100 items-center justify-center">
                      <Text className="text-stone-500">✕</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            <View className="flex-row items-center justify-between border-t border-stone-200 mt-4 pt-3">
              <T weight="medium" className="text-stone-500">
                Total
              </T>
              <T weight="bold" className="text-3xl">
                KES {formatMoney(total)}
              </T>
            </View>

            <T weight="medium" className="text-xs text-stone-500 mt-4 mb-2">
              Paid by
            </T>
            <View className="flex-row gap-2">
              {(
                [
                  ['CASH', 'Cash'],
                  ['MPESA_MANUAL', 'M-Pesa'],
                ] as [Payment, string][]
              ).map(([value, label]) => (
                <Pressable
                  key={value}
                  onPress={() => setPayment(value)}
                  className={`flex-1 rounded-xl py-3 items-center border ${payment === value ? 'bg-brand-50 border-brand-600' : 'bg-white border-stone-300'}`}
                >
                  <T weight="semibold" className={payment === value ? 'text-brand-700' : 'text-ink'}>
                    {label}
                  </T>
                </Pressable>
              ))}
            </View>
            {payment === 'MPESA_MANUAL' ? (
              <TextInput
                value={paymentRef}
                onChangeText={setPaymentRef}
                placeholder="M-Pesa code (optional), e.g. SJK4H2L9QZ"
                placeholderTextColor="#A8A29E"
                autoCapitalize="characters"
                className="bg-white border border-stone-300 rounded-xl px-3 py-3 mt-2 font-poppins text-ink"
              />
            ) : null}

            <Button
              title="Complete sale & print"
              onPress={completeSale}
              disabled={cart.length === 0}
              loading={busy}
              className="mt-4"
            />
          </Card>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

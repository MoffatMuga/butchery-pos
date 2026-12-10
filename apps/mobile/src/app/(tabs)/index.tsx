import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';
import { WebView } from 'react-native-webview';
import { Button, Card, EmptyState, Pill, ScreenHeader, SyncBadge, T } from '@/components/ui';
import CustomerPicker from '@/components/CustomerPicker';
import { useKeyboardHeight } from '@/lib/keyboard';
import { useSession } from '@/lib/session';
import { api, ApiError } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { splitGas } from '@/lib/gas';
import { useSellByCount, useTracksStock, useWeighOnly } from '@/lib/shop';
import { CartLine, createSale, kvGet, listProducts, LocalProduct } from '@/lib/db';
import { amountCents, formatKg, formatQty, unitName, formatMoney, gramsForAmount, parseAmountToCents, parseKgToGrams, sumCents } from '@/lib/money';
import { SimulatedScale } from '@/lib/scale';
import { useScale } from '@/lib/useScale';
import { getPrinter } from '@/lib/printer';
import BranchBar from '@/components/BranchBar';

type Payment = 'CASH' | 'MPESA' | 'PESAPAL' | 'MPESA_MANUAL' | 'CREDIT';

/** An M-Pesa request that has been sent to the customer's phone */
interface Stk {
  id: string;
  status: 'SENDING' | 'PENDING' | 'SUCCESS' | 'FAILED';
  amountCents: number;
  receipt?: string | null;
  message?: string | null;
  timedOut?: boolean;
}

const POLL_MS = 3000;
const GIVE_UP_MS = 90_000;

export default function Sell() {
  const { session, dataVersion, bumpData, refreshCounts, syncNow, subscription, branches, sellBranch } = useSession();
  const kb = useKeyboardHeight();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { scale, reading } = useScale();

  const [products, setProducts] = useState<LocalProduct[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [payment, setPayment] = useState<Payment>('CASH');
  const [paymentRef, setPaymentRef] = useState('');
  const [cashText, setCashText] = useState('');
  const [typedKg, setTypedKg] = useState('');
  const [busy, setBusy] = useState(false);
  const [entryModeChoice, setEntryMode] = useState<'WEIGH' | 'AMOUNT'>('WEIGH');
  const [amountText, setAmountText] = useState('');
  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const tracksStock = useTracksStock();
  const weighOnly = useWeighOnly();
  const byCount = useSellByCount();
  const [qty, setQty] = useState(1);
  const [brandSel, setBrandSel] = useState<string | null>(null);
  const entryMode: 'WEIGH' | 'AMOUNT' = weighOnly ? 'WEIGH' : entryModeChoice;
  const [mpesaEnabled, setMpesaEnabled] = useState(false);
  const [pesapalEnabled, setPesapalEnabled] = useState(false);
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const [stkPhone, setStkPhone] = useState('');
  const [stk, setStk] = useState<Stk | null>(null);

  const load = useCallback(async () => {
    setProducts(await listProducts({ activeOnly: true }));
    setMpesaEnabled((await kvGet('mpesa_enabled')) === '1');
    setPesapalEnabled((await kvGet('pesapal_enabled')) === '1');
  }, []);
  useEffect(() => {
    load();
  }, [load, dataVersion]);

  // gas: items are "Brand · size"; the cashier picks the brand, then the size
  const brands = useMemo(() => Array.from(new Set(products.map((p) => splitGas(p.name).brand))), [products]);
  const brandSizes = useMemo(() => products.filter((p) => splitGas(p.name).brand === brandSel), [products, brandSel]);
  function pickBrand(b: string) {
    setBrandSel(b);
    const list = products.filter((p) => splitGas(p.name).brand === b);
    setSelectedId(list.length === 1 ? list[0].id : null);
  }

  const selected = useMemo(() => products.find((p) => p.id === selectedId) ?? null, [products, selectedId]);

  // Stock left on the shelf after what is already in this cart. A shop that tracks stock cannot sell more than that.
  const inCartG = selected ? sumCents(cart.filter((l) => l.productId === selected.id).map((l) => l.grams)) : 0;
  const pendingG = byCount ? qty * 1000 : reading.grams;
  const availG = selected ? Math.max(0, selected.remainingG - inCartG) : 0;
  /** True when adding this much would take more than what is left (laundry tracks no stock, so it is never over) */
  const over = (g: number) => tracksStock && !!selected && g > availG;
  const cartGramsOf = (id: string) => sumCents(cart.filter((l) => l.productId === id).map((l) => l.grams));
  const soldOut = (p: { id: string; remainingG: number }) => tracksStock && p.remainingG - cartGramsOf(p.id) <= 0;
  const leftAfterG = selected ? selected.remainingG - inCartG - pendingG : 0;

  const lineAmount = selected ? amountCents(pendingG, selected.priceCents) : 0;
  const lineTotal = (l: CartLine) => l.fixedAmountCents ?? amountCents(l.grams, l.pricePerKgCents);
  const total = sumCents(cart.map(lineTotal));
  const canAdd = !!selected && reading.grams > 0 && reading.stable;

  // "Sell by amount": the customer says how much money, we work out the weight
  const cashGivenTyped = cashText.trim() === '' ? null : parseAmountToCents(cashText);
  const cashShort = payment === 'CASH' && cashGivenTyped !== null && cashGivenTyped < total;
  const typedAmountCents = parseAmountToCents(amountText) ?? 0;
  const amountGrams = selected ? gramsForAmount(typedAmountCents, selected.priceCents) : 0;
  const canAddAmount = !!selected && typedAmountCents > 0 && amountGrams > 0;

  // While an M-Pesa request is out (or paid), the cart is locked so the total cannot change under it
  const stkLocked = !!stk && stk.status !== 'FAILED';

  // Poll Safaricom's answer (through our server) every few seconds while the customer enters their PIN
  useEffect(() => {
    if (!session || !stk || stk.status !== 'PENDING' || stk.timedOut) return;
    const started = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - started > GIVE_UP_MS) {
        setStk((s) => (s && s.id === stk.id ? { ...s, timedOut: true } : s));
        return;
      }
      try {
        const v = await (payment === 'PESAPAL' ? api.pesapalStatus : api.mpesaStatus)(session.apiUrl, session.token, stk.id);
        if (v.status !== 'PENDING') {
          setStk((s) => (s && s.id === v.id ? { ...s, status: v.status, receipt: v.receipt, message: v.message } : s));
        }
      } catch {
        // a dropped connection mid-wait: keep trying until the time runs out
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [session, payment, stk?.id, stk?.status, stk?.timedOut]);

  // The moment Pesapal confirms (or refuses) the payment, close the payment page
  useEffect(() => {
    if (stk && stk.status !== 'PENDING' && stk.status !== 'SENDING') setPayUrl(null);
  }, [stk?.status]);

  async function sendStk() {
    if (!session || total <= 0) return;
    const id = Crypto.randomUUID();
    setStk({ id, status: 'SENDING', amountCents: total });
    try {
      const v = await api.mpesaRequest(session.apiUrl, session.token, { id, phone: stkPhone, amount: total / 100 });
      setStk({ id, status: v.status, amountCents: total, receipt: v.receipt, message: v.message });
    } catch (e) {
      setStk(null);
      Alert.alert(
        'Could not send the request',
        e instanceof ApiError && e.isNetwork
          ? 'No internet. Choose "M-Pesa code" or Cash instead, and type the M-Pesa code from the customer\'s message.'
          : e instanceof Error
            ? e.message
            : 'Please try again.',
      );
    }
  }

  async function startPesapal() {
    if (!session || total <= 0) return;
    const id = Crypto.randomUUID();
    setStk({ id, status: 'SENDING', amountCents: total });
    try {
      const v = await api.pesapalPay(session.apiUrl, session.token, { id, phone: stkPhone, amount: total / 100 });
      setStk({ id, status: v.status, amountCents: total, receipt: v.receipt, message: v.message });
      if (v.status === 'PENDING' && v.redirectUrl) setPayUrl(v.redirectUrl);
    } catch (e) {
      setStk(null);
      Alert.alert(
        'Could not start the payment',
        e instanceof ApiError && e.isNetwork ? 'No internet. Choose Cash or "M-Pesa code" instead.' : e instanceof Error ? e.message : 'Please try again.',
      );
    }
  }

  // The page we remember so the cashier can reopen it if they close it by mistake
  const [lastPayUrl, setLastPayUrl] = useState<string | null>(null);
  useEffect(() => {
    if (payUrl) setLastPayUrl(payUrl);
  }, [payUrl]);

  function cancelStk() {
    setPayUrl(null);
    if (stk?.status === 'SUCCESS') {
      Alert.alert('Customer already paid', `KES ${formatMoney(stk.amountCents)} was received (code ${stk.receipt ?? '—'}). Cancelling means you must record this payment yourself.`, [
        { text: 'Keep', style: 'cancel' },
        { text: 'Cancel anyway', style: 'destructive', onPress: () => setStk(null) },
      ]);
    } else {
      setStk(null);
    }
  }

  function checkAgain() {
    setStk((s) => (s ? { ...s, timedOut: false } : s));
  }

  function addByAmount() {
    if (!selected || !canAddAmount || stkLocked || over(amountGrams)) return;
    setCart((c) => [
      ...c,
      {
        productId: selected.id,
        productName: selected.name,
        grams: amountGrams,
        pricePerKgCents: selected.priceCents,
        fixedAmountCents: typedAmountCents,
      },
    ]);
    setAmountText('');
  }

  function addCount() {
    if (!selected || qty < 1 || stkLocked || over(qty * 1000)) return;
    const g = qty * 1000;
    setCart((c) => {
      const i = c.findIndex((l) => l.productId === selected.id && l.pricePerKgCents === selected.priceCents && l.fixedAmountCents === undefined);
      if (i >= 0) {
        const next = [...c];
        next[i] = { ...next[i], grams: next[i].grams + g };
        return next;
      }
      return [...c, { productId: selected.id, productName: selected.name, grams: g, pricePerKgCents: selected.priceCents }];
    });
    setQty(1);
  }

  function addToCart() {
    if (!selected || !canAdd || stkLocked || over(reading.grams)) return;
    setCart((c) => {
      // Same item at the same price: merge into one line, like a real till
      const i = c.findIndex((l) => l.productId === selected.id && l.pricePerKgCents === selected.priceCents && l.fixedAmountCents === undefined);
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
    if (stkLocked) return;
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
    if (subscription?.state === 'EXPIRED') {
      Alert.alert('Plan ended', 'Selling is switched off until the shop renews its plan. Ask the owner.');
      return;
    }
    if (cashShort) {
      Alert.alert('Cash is not enough', 'The cash given is less than the total. Fix the amount, or clear it if you did not count it.');
      return;
    }
    if (payment === 'CREDIT' && !customer) {
      Alert.alert('Choose a customer', 'Tap "Choose customer" to say who is taking this on credit.');
      return;
    }
    if ((payment === 'MPESA' || payment === 'PESAPAL') && stk?.status !== 'SUCCESS') {
      Alert.alert('Payment not received yet', 'Take the payment and wait for it to be confirmed first.');
      return;
    }
    setBusy(true);
    try {
      const sale = await createSale({
        id: Crypto.randomUUID(),
        deviceCode: session.deviceCode,
        businessName: session.businessName,
        cashierName: session.user.name,
        cashierId: session.user.id,
        paymentMethod: payment === 'PESAPAL' ? 'MPESA' : payment,
        paymentRef: payment === 'MPESA_MANUAL' ? paymentRef : payment === 'MPESA' || payment === 'PESAPAL' ? (stk?.receipt ?? undefined) : undefined,
        customer: payment === 'CREDIT' ? (customer ?? undefined) : undefined,
        mpesaPaymentId: payment === 'MPESA' || payment === 'PESAPAL' ? stk?.id : undefined,
        cashGivenCents: payment === 'CASH' && cashGivenTyped !== null && cashGivenTyped >= total ? cashGivenTyped : undefined,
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
      setCashText('');
      setPaymentRef('');
      setPayment('CASH');
      setCustomer(null);
      setStk(null);
      setPayUrl(null);
      setStkPhone('');
      setAmountText('');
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
        <ScreenHeader title={session.businessName} subtitle={`${session.user.name} · ${sellBranch && branches.length > 1 ? sellBranch.name : session.deviceCode}`} right={<SyncBadge />} />
        <BranchBar noAll />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerClassName="px-4 pb-8 gap-4">
        {/* 1. choose the item */}
        <View>
          <T weight="semibold" className="text-sm text-stone-600 mb-2">
            {byCount ? '1. Gas type' : '1. Choose item'}
          </T>
          {products.length === 0 ? (
            <Card>
              <EmptyState
                emoji="📦"
                title="No products yet"
                hint="Ask the owner to add items under More, Items and prices, then tap the sync badge above."
              />
            </Card>
          ) : byCount ? (
            <View>
              <View className="flex-row flex-wrap gap-2">
                {brands.map((b) => {
                  const on = b === brandSel;
                  return (
                    <Pressable key={b} onPress={() => pickBrand(b)} className={`rounded-xl px-4 py-3 border ${on ? 'bg-brand-600 border-brand-600' : 'bg-white border-stone-300'}`}>
                      <T weight="semibold" className={`text-base ${on ? 'text-white' : 'text-ink'}`}>{b}</T>
                    </Pressable>
                  );
                })}
              </View>
              {brandSel ? (
                <View className="mt-3">
                  <T weight="semibold" className="text-sm text-stone-600 mb-2">Size</T>
                  <View className="flex-row flex-wrap gap-2">
                    {brandSizes.map((p) => {
                      const on = p.id === selectedId;
                      return (
                        <Pressable key={p.id} onPress={() => setSelectedId(p.id)} className={`rounded-xl px-4 py-2.5 border items-center ${on ? 'bg-brand-600 border-brand-600' : 'bg-white border-stone-300'} ${soldOut(p) && !on ? 'opacity-50' : ''}`} style={{ minWidth: 96 }}>
                          <T weight="bold" className={`text-lg ${on ? 'text-white' : 'text-ink'}`}>{splitGas(p.name).size || 'Cylinder'}</T>
                          <T className={`text-xs ${on ? 'text-brand-100' : 'text-stone-500'}`}>KES {formatMoney(p.priceCents)}{tracksStock ? (soldOut(p) ? ' · out of stock' : ` · ${formatQty(Math.max(0, p.remainingG - cartGramsOf(p.id)), true)} left`) : ''}</T>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : (
                <T className="text-sm text-stone-400 mt-2">Choose the gas type, then the size</T>
              )}
            </View>
          ) : (
            <View className="flex-row flex-wrap gap-2">
              {products.map((p) => {
                const on = p.id === selectedId;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => setSelectedId(p.id)}
                    className={`rounded-xl px-3.5 py-2.5 border ${on ? 'bg-brand-600 border-brand-600' : 'bg-white border-stone-300'} ${soldOut(p) && !on ? 'opacity-50' : ''}`}
                  >
                    <T weight="semibold" className={`text-base ${on ? 'text-white' : 'text-ink'}`}>
                      {p.name}
                    </T>
                    <T className={`text-xs ${on ? 'text-brand-100' : 'text-stone-500'}`}>
                      {formatMoney(p.priceCents)}{byCount ? ' each' : '/kg'}{tracksStock ? (soldOut(p) ? ' · out of stock' : ` · ${formatQty(Math.max(0, p.remainingG - cartGramsOf(p.id)), byCount)} ${byCount ? 'in stock' : 'kg left'}`) : ''}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {byCount ? (
        <View>
          <T weight="semibold" className="text-sm text-stone-600 mb-2">
            2. How many
          </T>
          <Card>
            <View className="flex-row items-center justify-center my-2" style={{ gap: 24 }}>
              <Pressable onPress={() => setQty((q) => Math.max(1, q - 1))} className="w-14 h-14 rounded-full bg-stone-100 active:bg-stone-200 items-center justify-center">
                <T weight="bold" className="text-3xl text-stone-600">−</T>
              </Pressable>
              <View className="items-center" style={{ minWidth: 90 }}>
                <T weight="bold" className="text-6xl">{qty}</T>
                <T className="text-sm text-stone-500">{unitName(true, qty * 1000)}</T>
              </View>
              <Pressable onPress={() => setQty((q) => q + 1)} className="w-14 h-14 rounded-full bg-brand-600 active:bg-brand-700 items-center justify-center">
                <T weight="bold" className="text-3xl text-white">+</T>
              </Pressable>
            </View>
            {selected ? (
              <View className="items-center mb-3">
                <T className="text-sm text-stone-500">{formatMoney(selected.priceCents)} each</T>
                <T weight="bold" className="text-2xl text-brand-700">KES {formatMoney(lineAmount)}</T>
                {over(qty * 1000) ? (
                  <T className="text-xs text-red-700 mt-1">{availG > 0 ? `Only ${formatQty(availG, true)} left in stock, you cannot add more.` : 'Out of stock'}</T>
                ) : null}
              </View>
            ) : (
              <T className="text-center text-sm text-stone-400 mb-3">Choose an item first</T>
            )}
            <Button title={selected ? `Add ${qty} to cart` : 'Add to cart'} onPress={addCount} disabled={!selected || stkLocked || over(qty * 1000)} />
          </Card>
        </View>

        ) : (
        <View>
          <View className="flex-row items-center justify-between mb-2">
            <T weight="semibold" className="text-sm text-stone-600">
              2. {entryMode === 'WEIGH' ? 'Weigh' : 'Amount'}
            </T>
            {weighOnly ? null : <View className="flex-row bg-stone-200 rounded-full p-0.5">
              {(
                [
                  ['WEIGH', 'By weight'],
                  ['AMOUNT', 'By amount'],
                ] as ['WEIGH' | 'AMOUNT', string][]
              ).map(([m, label]) => (
                <Pressable key={m} onPress={() => setEntryMode(m)} className={`rounded-full px-3 py-1 ${entryMode === m ? 'bg-white' : ''}`}>
                  <T weight="medium" className={`text-xs ${entryMode === m ? 'text-ink' : 'text-stone-500'}`}>
                    {label}
                  </T>
                </Pressable>
              ))}
            </View>}
          </View>

          {entryMode === 'AMOUNT' ? (
            <Card>
              <T className="text-xs text-stone-500 mb-2">The customer says how much money; the weight is worked out for you.</T>
              <TextInput
                value={amountText}
                onChangeText={setAmountText}
                placeholder="Amount in KES, e.g. 500"
                placeholderTextColor="#A8A29E"
                keyboardType="decimal-pad"
                className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins-semibold text-ink text-2xl text-center"
              />
              {selected && typedAmountCents > 0 ? (
                <View className="items-center mt-3">
                  <T className="text-sm text-stone-500">
                    KES {formatMoney(typedAmountCents)} at {formatMoney(selected.priceCents)} per kg buys
                  </T>
                  <View className="flex-row items-baseline">
                    <T weight="bold" className="text-5xl text-brand-700">
                      {formatKg(amountGrams)}
                    </T>
                    <T weight="medium" className="text-xl text-stone-500 ml-2">
                      kg
                    </T>
                  </View>
                  {over(amountGrams) ? (
                    <T className="text-xs text-red-700 mt-1">
                      {availG > 0 ? `Only ${formatKg(availG)} kg left in stock, you cannot add more.` : 'Out of stock'}
                    </T>
                  ) : null}
                </View>
              ) : (
                <T className="text-center text-sm text-stone-400 mt-3">{selected ? 'Type the amount' : 'Choose an item first'}</T>
              )}
              <Button
                title={canAddAmount ? `Add KES ${formatMoney(typedAmountCents)} (${formatKg(amountGrams)} kg) to cart` : 'Add to cart'}
                onPress={addByAmount}
                disabled={!canAddAmount || stkLocked || over(amountGrams)}
                className="mt-4"
              />
              <T className="text-xs text-stone-400 text-center mt-2">Put the meat on the scale to check the weight before cutting more.</T>
            </Card>
          ) : null}

          {entryMode === 'WEIGH' ? (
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
                {over(reading.grams) ? (
                  <T className="text-xs text-red-700 mt-1">
                    {availG > 0 ? `Only ${formatKg(availG)} kg left in stock, you cannot add more.` : 'Out of stock'}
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
                    className="flex-1 bg-white border border-stone-300 focus:border-brand-600 rounded-lg px-3 py-2.5 font-poppins text-ink"
                  />
                  <Button title="Set" variant="secondary" small onPress={setTyped} />
                  <Button title="Tare" variant="secondary" small onPress={() => { scale.tare(); setTypedKg(''); }} />
                </View>
              </View>
            ) : null}

            <Button
              title={canAdd ? `Add ${formatKg(reading.grams)} kg to cart` : 'Add to cart'}
              onPress={addToCart}
              disabled={!canAdd || stkLocked || over(reading.grams)}
              className="mt-4"
            />
          </Card>
          ) : null}
        </View>
        )}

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
                  <View key={`${l.productId}-${l.pricePerKgCents}-${i}`} className="flex-row items-center">
                    <View className="flex-1">
                      <T weight="semibold">{l.productName}</T>
                      <T className="text-xs text-stone-500">
                        {formatQty(l.grams, byCount)} {unitName(byCount, l.grams)} × {formatMoney(l.pricePerKgCents)}
                      </T>
                    </View>
                    <T weight="semibold" className="mr-3">
                      {formatMoney(lineTotal(l))}
                    </T>
                    <Pressable
                      onPress={() => removeLine(i)}
                      disabled={stkLocked}
                      hitSlop={10}
                      className={`w-8 h-8 rounded-full bg-stone-100 items-center justify-center ${stkLocked ? 'opacity-30' : ''}`}
                    >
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
            <View className="flex-row flex-wrap gap-2">
              {(
                [
                  ['CASH', 'Cash'],
                  ...(mpesaEnabled ? [['MPESA', 'M-Pesa request']] : []),
                  ...(pesapalEnabled ? [['PESAPAL', 'Pesapal (M-Pesa / card)']] : []),
                  ['MPESA_MANUAL', 'M-Pesa code'],
                  ['CREDIT', 'On credit'],
                ] as [Payment, string][]
              ).map(([value, label]) => (
                <Pressable
                  key={value}
                  disabled={stkLocked && value !== payment}
                  onPress={() => setPayment(value)}
                  style={{ width: '48.5%' }}
                  className={`rounded-xl py-3 items-center border ${payment === value ? 'bg-brand-50 border-brand-600' : 'bg-white border-stone-300'} ${stkLocked && value !== payment ? 'opacity-40' : ''}`}
                >
                  <T weight="semibold" className={payment === value ? 'text-brand-700' : 'text-ink'}>
                    {label}
                  </T>
                </Pressable>
              ))}
            </View>

            {payment === 'CASH' ? (
              <View className="mt-2">
                <T weight="medium" className="text-xs text-stone-500 mb-1.5">
                  Cash received (type what the customer gave)
                </T>
                <TextInput
                  value={cashText}
                  onChangeText={setCashText}
                  placeholder="e.g. 1000"
                  placeholderTextColor="#A8A29E"
                  keyboardType="decimal-pad"
                  className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins-semibold text-ink text-xl"
                />
                {cashGivenTyped !== null && total > 0 ? (
                  cashGivenTyped >= total ? (
                    <View className="flex-row items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 mt-2">
                      <T className="text-emerald-800 text-sm">Change to give back</T>
                      <T weight="bold" className="text-emerald-800 text-lg">
                        KES {formatMoney(cashGivenTyped - total)}
                      </T>
                    </View>
                  ) : (
                    <View className="bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 mt-2">
                      <T weight="semibold" className="text-red-800">
                        KES {formatMoney(total - cashGivenTyped)} short
                      </T>
                    </View>
                  )
                ) : null}
              </View>
            ) : null}

            {payment === 'MPESA_MANUAL' ? (
              <TextInput
                value={paymentRef}
                onChangeText={setPaymentRef}
                placeholder="M-Pesa code (optional), e.g. SJK4H2L9QZ"
                placeholderTextColor="#A8A29E"
                autoCapitalize="characters"
                className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 mt-2 font-poppins text-ink"
              />
            ) : null}

            {payment === 'CREDIT' ? (
              <View className="mt-2 flex-row items-center bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-3">
                <View className="flex-1">
                  <T className="text-xs text-amber-800">Customer (will owe KES {formatMoney(total)})</T>
                  <T weight="semibold">{customer ? customer.name : 'Nobody chosen yet'}</T>
                </View>
                <Button title={customer ? 'Change' : 'Choose customer'} variant="secondary" small onPress={() => setPickerOpen(true)} />
              </View>
            ) : null}

            {payment === 'MPESA' || payment === 'PESAPAL' ? (
              <View className="mt-2 border border-stone-200 rounded-xl p-3 gap-2">
                {!stk || stk.status === 'FAILED' ? (
                  <>
                    {stk?.status === 'FAILED' ? (
                      <View className="bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        <T className="text-sm text-red-800">{stk.message ?? 'The payment did not go through.'}</T>
                      </View>
                    ) : null}
                    <TextInput
                      value={stkPhone}
                      onChangeText={setStkPhone}
                      placeholder="Customer's M-Pesa number, e.g. 0712 345 678"
                      placeholderTextColor="#A8A29E"
                      keyboardType="phone-pad"
                      className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins text-ink"
                    />
                    <Button
                      title={total > 0 ? `${payment === 'PESAPAL' ? 'Charge' : 'Ask for'} KES ${Math.max(1, Math.round(total / 100)).toLocaleString('en-KE')}` : 'Ask for payment'}
                      onPress={payment === 'PESAPAL' ? startPesapal : sendStk}
                      disabled={total <= 0 || stkPhone.replace(/\D/g, '').length < 9}
                    />
                    <T className="text-xs text-stone-400 text-center">
                      {payment === 'PESAPAL'
                        ? 'The Pesapal page opens here with the number filled in. The customer chooses M-Pesa (or card) and pays. Needs internet.'
                        : 'The customer gets a prompt on their phone and enters their M-Pesa PIN. Needs internet.'}
                    </T>
                  </>
                ) : stk.status === 'SUCCESS' ? (
                  <View className="items-center py-1">
                    <T weight="bold" className="text-emerald-700 text-lg">
                      ✓ Payment received
                    </T>
                    <T className="text-sm text-stone-600">
                      KES {formatMoney(stk.amountCents)}
                      {stk.receipt ? ` · code ${stk.receipt}` : ''}
                    </T>
                    <Pressable onPress={cancelStk} hitSlop={8} className="mt-1">
                      <T className="text-xs text-stone-400">Not for this sale?</T>
                    </Pressable>
                  </View>
                ) : (
                  <View className="items-center py-1 gap-1">
                    <T weight="semibold">{stk.status === 'SENDING' ? 'Sending request…' : stk.timedOut ? 'No answer yet' : payment === 'PESAPAL' ? 'Waiting for the customer to pay…' : 'Waiting for the customer to enter their PIN…'}</T>
                    {payment === 'PESAPAL' && lastPayUrl && !payUrl && stk.status === 'PENDING' ? <Button title="Open payment page" small onPress={() => setPayUrl(lastPayUrl)} /> : null}
                    {stk.timedOut ? (
                      <>
                        <T className="text-xs text-stone-500 text-center">They may still pay. Check again before asking a second time, or the customer could be charged twice.</T>
                        <View className="flex-row gap-2 mt-1">
                          <Button title="Check again" small onPress={checkAgain} />
                          <Button title="Use another way" variant="secondary" small onPress={cancelStk} />
                        </View>
                      </>
                    ) : (
                      <Pressable onPress={cancelStk} hitSlop={8}>
                        <T className="text-xs text-stone-400">Cancel</T>
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            ) : null}

            <Button
              title="Complete sale & print"
              onPress={completeSale}
              disabled={cart.length === 0 || cashShort || ((payment === 'MPESA' || payment === 'PESAPAL') && stk?.status !== 'SUCCESS') || (payment === 'CREDIT' && !customer)}
              loading={busy}
              className="mt-4"
            />
          </Card>
        </View>
        <View style={{ height: kb }} />
      </ScrollView>
      <Modal visible={!!payUrl} animationType="slide" onRequestClose={() => setPayUrl(null)}>
        <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-stone-200">
            <T weight="semibold">Customer payment · KES {stk ? Math.max(1, Math.round(stk.amountCents / 100)).toLocaleString('en-KE') : ''}</T>
            <Pressable onPress={() => setPayUrl(null)} hitSlop={10}>
              <T weight="semibold" className="text-brand-700">
                Close
              </T>
            </Pressable>
          </View>
          {payUrl ? (
            <WebView
              source={{ uri: payUrl }}
              startInLoadingState
              onNavigationStateChange={(nav) => {
                // Pesapal sends the customer back to our "thank you" page when they are done
                if (API_URL && nav.url.startsWith(`${API_URL}/pesapal/return`)) setPayUrl(null);
              }}
            />
          ) : null}
        </View>
      </Modal>
      <CustomerPicker visible={pickerOpen} onClose={() => setPickerOpen(false)} onPick={setCustomer} />
    </KeyboardAvoidingView>
  );
}

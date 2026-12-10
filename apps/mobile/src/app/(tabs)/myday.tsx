import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';
import { Button, Card, Pill, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { addExpense, dayFigures, DayFigures, getClose, kvGet, listExpensesForDay, listProducts, LocalClose, LocalExpense, LocalProduct, saveClose } from '@/lib/db';
import { differenceCents, EXPENSE_CATEGORIES, expectedCashCents, expenseLabel, localDateKey } from '@/lib/dayclose';
import { formatKg, formatMoney, formatQty, parseAmountToCents, parseKgToGrams } from '@/lib/money';
import { useKeyboardHeight } from '@/lib/keyboard';
import { useSession } from '@/lib/session';
import { useSellByCount, useTracksStock } from '@/lib/shop';

const EMPTY: DayFigures = { cashSalesCents: 0, mpesaSalesCents: 0, creditSalesCents: 0, cashPaymentsCents: 0, cashExpensesCents: 0 };
const inputCls = 'bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins text-ink';

export default function MyDay() {
  const { session, dataVersion, bumpData, refreshCounts, syncNow, sync } = useSession();
  const kb = useKeyboardHeight();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id ?? '';
  const isOwner = session?.user.role === 'OWNER';
  const [date, setDate] = useState(localDateKey());
  const [figures, setFigures] = useState<DayFigures>(EMPTY);
  const [expenses, setExpenses] = useState<LocalExpense[]>([]);
  const [closed, setClosed] = useState<LocalClose | null>(null);
  const [products, setProducts] = useState<LocalProduct[]>([]);

  const [opening, setOpening] = useState('');
  const [counted, setCounted] = useState('');
  const [note, setNote] = useState('');
  const [recounting, setRecounting] = useState(false);

  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState<string>('TRANSPORT');
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [fromTill, setFromTill] = useState(true);
  const [productId, setProductId] = useState<string | null>(null);
  const [kg, setKg] = useState('');

  const load = useCallback(async () => {
    const today = localDateKey();
    setDate(today);
    const [f, e, c, p, last] = await Promise.all([dayFigures(today, userId), listExpensesForDay(today), getClose(today, userId), listProducts({ activeOnly: true }), kvGet('last_counted_cents')]);
    setFigures(f);
    setExpenses(e);
    setClosed(c);
    setProducts(p);
    // Most days the till starts with what was left in it the day before
    setOpening((o) => (o === '' && last ? String(Number(last) / 100) : o));
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, dataVersion]),
  );
  useEffect(() => {
    load();
  }, [load]);

  const openingCents = parseAmountToCents(opening) ?? 0;
  const countedCents = parseAmountToCents(counted);
  const expected = useMemo(() => expectedCashCents({ openingCents, ...figures }), [openingCents, figures]);
  const diff = countedCents == null ? null : differenceCents(countedCents, expected);

  const tracksStock = useTracksStock();
  const byCount = useSellByCount();
  const categories = EXPENSE_CATEGORIES.filter(([k]) => (isOwner && tracksStock) || k !== 'STOCK_PURCHASE');
  const purchase = category === 'STOCK_PURCHASE';

  function openAdd() {
    setCategory(categories[0][0] === 'STOCK_PURCHASE' ? 'STOCK_PURCHASE' : 'TRANSPORT');
    setAmount('');
    setDesc('');
    setKg('');
    setProductId(null);
    setFromTill(true);
    setAdding(true);
  }

  async function saveExpense() {
    const cents = parseAmountToCents(amount);
    if (!cents) {
      Alert.alert('Enter the amount', 'Type how much was spent, for example 1500');
      return;
    }
    let grams: number | undefined;
    let product: { id: string; name: string } | undefined;
    if (purchase && productId) {
      const g = parseKgToGrams(kg);
      if (!g) {
        Alert.alert('Enter the kg', 'Type how many kg of this meat came in, for example 48.5');
        return;
      }
      grams = g;
      product = { id: productId, name: products.find((p) => p.id === productId)?.name ?? '' };
    }
    try {
      await addExpense({ id: Crypto.randomUUID(), userId, category, description: desc, amountCents: cents, paidFromCash: fromTill, product, grams });
      setAdding(false);
      bumpData();
      await refreshCounts();
      syncNow();
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Please try again.');
    }
  }

  async function submitClose() {
    if (countedCents == null) {
      Alert.alert('Count the cash', 'Type the total cash in the till right now');
      return;
    }
    try {
      await saveClose({ id: Crypto.randomUUID(), userId, date, openingCents, countedCents, note });
      setRecounting(false);
      setCounted('');
      setNote('');
      bumpData();
      await refreshCounts();
      syncNow();
    } catch (e) {
      Alert.alert('Could not save the count', e instanceof Error ? e.message : 'Please try again.');
    }
  }

  const showForm = !closed || recounting;
  const closedDiff = closed ? differenceCents(closed.countedCents, closed.expectedCents) : 0;

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="My day" subtitle="Spending and counting the till" right={<SyncBadge />} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-4 pb-10 gap-3"
        refreshControl={<RefreshControl refreshing={sync.syncing} onRefresh={syncNow} tintColor="#B42318" />}
      >
        <Card className="gap-1.5">
          <T weight="semibold">What came in today</T>
          <Row label="Cash sales" value={figures.cashSalesCents} />
          <Row label="Debts collected in cash" value={figures.cashPaymentsCents} />
          <Row label="M-Pesa sales" value={figures.mpesaSalesCents} muted />
          <Row label="On credit (not paid)" value={figures.creditSalesCents} muted />
        </Card>

        <View className="flex-row items-center justify-between mt-1">
          <T weight="bold" className="text-lg">
            Spending
          </T>
          <Button title="+ Expense" variant="secondary" small onPress={openAdd} />
        </View>
        {expenses.length === 0 ? (
          <Card>
            <T className="text-stone-500 text-sm">Nothing recorded today. Add what you pay for meat, transport, packaging and so on, so the owner sees profit.</T>
          </Card>
        ) : (
          expenses.map((x) => (
            <Card key={x.id} className="flex-row items-center">
              <View className="flex-1 pr-2">
                <T weight="semibold">{expenseLabel(x.category)}</T>
                <T className="text-xs text-stone-500" numberOfLines={2}>
                  {[x.productName && x.grams ? `${x.productName} ${formatQty(x.grams, byCount)} ${byCount ? 'pcs' : 'kg'}` : null, x.description, x.paidFromCash ? 'from till' : null, x.status === 'PENDING' ? 'waiting to upload' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </T>
              </View>
              <T weight="bold">{formatMoney(x.amountCents)}</T>
            </Card>
          ))
        )}

        <T weight="bold" className="text-lg mt-1">
          Close the day
        </T>
        {showForm ? (
          <Card className="gap-3">
            <View>
              <T className="text-xs text-stone-500 mb-1">Cash in the till at the start of the day (KES)</T>
              <TextInput value={opening} onChangeText={setOpening} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#A8A29E" className={inputCls} />
            </View>
            <View className="flex-row justify-between">
              <T className="text-stone-600">Should be in the till</T>
              <T weight="bold">KES {formatMoney(expected)}</T>
            </View>
            <View>
              <T className="text-xs text-stone-500 mb-1">Cash you counted now (KES)</T>
              <TextInput value={counted} onChangeText={setCounted} keyboardType="decimal-pad" placeholder="Count the cash and type the total" placeholderTextColor="#A8A29E" className={`${inputCls} text-lg`} />
            </View>
            {diff != null ? (
              <View className={`rounded-xl p-3 ${diff === 0 ? 'bg-emerald-50' : diff < 0 ? 'bg-red-50' : 'bg-amber-50'}`}>
                <T weight="bold" className={diff === 0 ? 'text-emerald-800' : diff < 0 ? 'text-red-800' : 'text-amber-800'}>
                  {diff === 0 ? 'Balanced. Nothing missing.' : diff < 0 ? `Short by KES ${formatMoney(-diff)}` : `Over by KES ${formatMoney(diff)}`}
                </T>
              </View>
            ) : null}
            <TextInput value={note} onChangeText={setNote} placeholder="Note (optional)" placeholderTextColor="#A8A29E" className={inputCls} />
            <View className="flex-row gap-2">
              {recounting ? <Button title="Cancel" variant="secondary" onPress={() => setRecounting(false)} className="flex-1" /> : null}
              <Button title="Save the count" onPress={submitClose} disabled={countedCents == null} className="flex-1" />
            </View>
          </Card>
        ) : closed ? (
          <Card className="gap-2">
            <View className="flex-row items-center justify-between">
              <T weight="semibold">Counted KES {formatMoney(closed.countedCents)}</T>
              <Pill label={closedDiff === 0 ? 'Balanced' : closedDiff < 0 ? `Short ${formatMoney(-closedDiff)}` : `Over ${formatMoney(closedDiff)}`} tone={closedDiff === 0 ? 'green' : closedDiff < 0 ? 'red' : 'amber'} />
            </View>
            <T className="text-xs text-stone-500">{closed.status === 'SYNCED' ? 'The owner can see this.' : 'Waiting to upload.'}</T>
            <Button
              title="Count again"
              variant="secondary"
              small
              onPress={() => {
                setOpening(String(closed.openingCents / 100));
                setRecounting(true);
              }}
            />
          </Card>
        ) : null}
        <View style={{ height: kb }} />
      </ScrollView>

      <Modal visible={adding} transparent animationType="slide" onRequestClose={() => setAdding(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end bg-black/40">
          <View className="bg-white rounded-t-3xl p-5 gap-3" style={{ paddingBottom: Math.max(insets.bottom, 16), maxHeight: '90%' }}>
            <T weight="bold" className="text-xl">
              New expense
            </T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
              {categories.map(([k, label]) => (
                <Pressable key={k} onPress={() => setCategory(k)} className={`rounded-full px-3.5 py-2 border ${category === k ? 'bg-brand-50 border-brand-600' : 'bg-white border-stone-300'}`}>
                  <T weight="semibold" className={`text-sm ${category === k ? 'text-brand-700' : 'text-ink'}`}>
                    {label}
                  </T>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="Amount (KES)" placeholderTextColor="#A8A29E" className={`${inputCls} text-lg`} />
            {purchase ? (
              <>
                <T className="text-xs text-stone-500">Which meat came in? (optional: adds it to your stock)</T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                  {products.map((p) => (
                    <Pressable key={p.id} onPress={() => setProductId(productId === p.id ? null : p.id)} className={`rounded-full px-3.5 py-2 border ${productId === p.id ? 'bg-brand-50 border-brand-600' : 'bg-white border-stone-300'}`}>
                      <T weight="semibold" className={`text-sm ${productId === p.id ? 'text-brand-700' : 'text-ink'}`}>
                        {p.name}
                      </T>
                    </Pressable>
                  ))}
                </ScrollView>
                {productId ? <TextInput value={kg} onChangeText={setKg} keyboardType="decimal-pad" placeholder={byCount ? 'Cylinders received, e.g. 20' : 'Kg received, e.g. 48.5'} placeholderTextColor="#A8A29E" className={inputCls} /> : null}
              </>
            ) : null}
            <TextInput value={desc} onChangeText={setDesc} placeholder="Note (optional)" placeholderTextColor="#A8A29E" className={inputCls} />
            <Pressable onPress={() => setFromTill(!fromTill)} className="flex-row items-center gap-2">
              <View className={`h-5 w-5 rounded border items-center justify-center ${fromTill ? 'bg-brand-600 border-brand-600' : 'border-stone-400'}`}>
                {fromTill ? <T className="text-white text-xs">✓</T> : null}
              </View>
              <T className="text-sm">Paid from the till cash</T>
            </Pressable>
            <View className="flex-row gap-2">
              <Button title="Cancel" variant="secondary" onPress={() => setAdding(false)} className="flex-1" />
              <Button title="Save" onPress={saveExpense} className="flex-1" />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function Row({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return (
    <View className="flex-row justify-between">
      <T className={muted ? 'text-stone-500' : ''}>{label}</T>
      <T weight="semibold" className={muted ? 'text-stone-500' : ''}>
        {formatMoney(value)}
      </T>
    </View>
  );
}

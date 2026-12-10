import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';
import { Button, Card, EmptyState, Pill, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { addCustomer, addCustomerPayment, listCustomers, LocalCustomer } from '@/lib/db';
import { formatMoney, parseAmountToCents } from '@/lib/money';
import { useSession } from '@/lib/session';

type Method = 'CASH' | 'MPESA_MANUAL';

export default function Customers() {
  const { dataVersion, bumpData, refreshCounts, syncNow, sync, session } = useSession();
  const insets = useSafeAreaInsets();
  const [customers, setCustomers] = useState<LocalCustomer[]>([]);
  const [query, setQuery] = useState('');
  const [paying, setPaying] = useState<LocalCustomer | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Method>('CASH');
  const [ref, setRef] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  useFocusEffect(
    useCallback(() => {
      listCustomers().then(setCustomers);
    }, [dataVersion]),
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? customers.filter((c) => c.name.toLowerCase().includes(q) || (c.phone ?? '').includes(q)) : customers;
    return [...list].sort((a, b) => b.owedCents - a.owedCents || a.name.localeCompare(b.name));
  }, [customers, query]);

  const totalOwed = customers.reduce((s, c) => s + Math.max(0, c.owedCents), 0);

  function openPay(c: LocalCustomer) {
    setPaying(c);
    setAmount(c.owedCents > 0 ? String(c.owedCents / 100) : '');
    setMethod('CASH');
    setRef('');
  }

  async function savePayment() {
    if (!paying) return;
    const cents = parseAmountToCents(amount);
    if (!cents) {
      Alert.alert('Enter the amount', 'Type how much the customer paid, for example 500');
      return;
    }
    try {
      await addCustomerPayment({ id: Crypto.randomUUID(), userId: session?.user.id, customerId: paying.id, amountCents: cents, method, ref: method === 'MPESA_MANUAL' ? ref : undefined });
      setPaying(null);
      bumpData();
      await refreshCounts();
      syncNow();
    } catch (e) {
      Alert.alert('Could not save the payment', e instanceof Error ? e.message : 'Please try again.');
    }
  }

  async function saveCustomer() {
    try {
      await addCustomer({ id: Crypto.randomUUID(), name: newName, phone: newPhone });
      setAdding(false);
      setNewName('');
      setNewPhone('');
      bumpData();
      await refreshCounts();
      syncNow();
    } catch (e) {
      Alert.alert('Could not add the customer', e instanceof Error ? e.message : 'Please try again.');
    }
  }

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Customers" subtitle="Who owes money (deni)" right={<SyncBadge />} />
      <FlatList
        data={shown}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-4 pb-8 gap-2"
        refreshControl={<RefreshControl refreshing={sync.syncing} onRefresh={syncNow} tintColor="#B42318" />}
        ListHeaderComponent={
          <View className="gap-2 mb-1">
            <Card className="bg-brand-600 border-brand-600">
              <T className="text-brand-100 text-xs">Owed to you</T>
              <T weight="bold" className="text-white text-3xl">
                KES {formatMoney(totalOwed)}
              </T>
            </Card>
            <View className="flex-row gap-2">
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search"
                placeholderTextColor="#A8A29E"
                className="flex-1 bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-2.5 font-poppins text-ink"
              />
              <Button title="+ Add" variant="secondary" small onPress={() => setAdding(true)} />
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState emoji="🤝" title="No customers yet" hint="Add a customer here, or when you sell on credit." />}
        renderItem={({ item }) => (
          <Pressable onPress={() => openPay(item)}>
            <Card className="flex-row items-center">
              <View className="flex-1">
                <T weight="semibold">{item.name}</T>
                <T className="text-xs text-stone-500">{item.phone ?? 'No phone'}{item.pending ? ' · waiting to upload' : ''}</T>
              </View>
              {item.owedCents > 0 ? (
                <View className="items-end gap-1">
                  <T weight="bold" className="text-brand-700">
                    {formatMoney(item.owedCents)}
                  </T>
                  <Pill label="Collect" tone="amber" />
                </View>
              ) : item.owedCents < 0 ? (
                <Pill label={`Paid ahead ${formatMoney(-item.owedCents)}`} tone="green" />
              ) : (
                <T className="text-xs text-stone-400">Owes nothing</T>
              )}
            </Card>
          </Pressable>
        )}
      />

      {/* collect a payment */}
      <Modal visible={!!paying} transparent animationType="slide" onRequestClose={() => setPaying(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end bg-black/40">
          <View className="bg-white rounded-t-3xl p-5 gap-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
            <T weight="bold" className="text-xl">
              {paying?.name}
            </T>
            <T className="text-stone-500">
              {paying && paying.owedCents > 0 ? `Owes KES ${formatMoney(paying.owedCents)}` : 'Owes nothing right now'}
            </T>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              placeholder="Amount paid (KES)"
              placeholderTextColor="#A8A29E"
              keyboardType="decimal-pad"
              className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins text-ink text-lg"
            />
            <View className="flex-row gap-2">
              {([['CASH', 'Cash'], ['MPESA_MANUAL', 'M-Pesa']] as [Method, string][]).map(([v, label]) => (
                <Pressable
                  key={v}
                  onPress={() => setMethod(v)}
                  className={`flex-1 rounded-xl py-3 items-center border ${method === v ? 'bg-brand-50 border-brand-600' : 'bg-white border-stone-300'}`}
                >
                  <T weight="semibold" className={method === v ? 'text-brand-700' : 'text-ink'}>
                    {label}
                  </T>
                </Pressable>
              ))}
            </View>
            {method === 'MPESA_MANUAL' ? (
              <TextInput
                value={ref}
                onChangeText={setRef}
                placeholder="M-Pesa code (optional)"
                placeholderTextColor="#A8A29E"
                autoCapitalize="characters"
                className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins text-ink"
              />
            ) : null}
            <View className="flex-row gap-2">
              <Button title="Cancel" variant="secondary" onPress={() => setPaying(null)} className="flex-1" />
              <Button title="Save payment" onPress={savePayment} className="flex-1" />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* add a customer */}
      <Modal visible={adding} transparent animationType="slide" onRequestClose={() => setAdding(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end bg-black/40">
          <View className="bg-white rounded-t-3xl p-5 gap-3" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
            <T weight="bold" className="text-xl">
              New customer
            </T>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Name"
              placeholderTextColor="#A8A29E"
              className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins text-ink"
            />
            <TextInput
              value={newPhone}
              onChangeText={setNewPhone}
              placeholder="Phone (optional)"
              placeholderTextColor="#A8A29E"
              keyboardType="phone-pad"
              className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins text-ink"
            />
            <View className="flex-row gap-2">
              <Button title="Cancel" variant="secondary" onPress={() => setAdding(false)} className="flex-1" />
              <Button title="Add" onPress={saveCustomer} disabled={!newName.trim()} className="flex-1" />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

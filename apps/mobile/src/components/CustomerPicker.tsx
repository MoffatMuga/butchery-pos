import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';
import { Button, T } from '@/components/ui';
import { addCustomer, listCustomers, LocalCustomer } from '@/lib/db';
import { formatMoney } from '@/lib/money';
import { useSession } from '@/lib/session';

/** Choose who is taking goods on credit, or add them on the spot (works with no internet). */
export default function CustomerPicker({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (c: { id: string; name: string }) => void;
}) {
  const insets = useSafeAreaInsets();
  const { dataVersion, bumpData, refreshCounts, syncNow } = useSession();
  const [customers, setCustomers] = useState<LocalCustomer[]>([]);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (visible) listCustomers().then(setCustomers);
  }, [visible, dataVersion]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? customers.filter((c) => c.name.toLowerCase().includes(q) || (c.phone ?? '').includes(q)) : customers;
  }, [customers, query]);

  async function create() {
    try {
      const id = Crypto.randomUUID();
      await addCustomer({ id, name, phone });
      bumpData();
      await refreshCounts();
      syncNow();
      onPick({ id, name: name.trim() });
      setName('');
      setPhone('');
      setAdding(false);
      setQuery('');
    } catch (e) {
      Alert.alert('Could not add the customer', e instanceof Error ? e.message : 'Please try again.');
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-paper" style={{ paddingTop: Math.max(insets.top, 12), paddingBottom: insets.bottom }}>
        <View className="flex-row items-center justify-between px-4 pb-3">
          <T weight="bold" className="text-xl">
            Who is buying on credit?
          </T>
          <Pressable onPress={onClose} hitSlop={10}>
            <T weight="medium" className="text-brand-700">
              Close
            </T>
          </Pressable>
        </View>

        <View className="px-4 gap-3">
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name or phone"
            placeholderTextColor="#A8A29E"
            className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins text-ink"
          />
          {adding ? (
            <View className="bg-white border border-stone-200 rounded-2xl p-4 gap-2">
              <T weight="semibold">New customer</T>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Name"
                placeholderTextColor="#A8A29E"
                className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins text-ink"
              />
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="Phone (optional)"
                placeholderTextColor="#A8A29E"
                keyboardType="phone-pad"
                className="bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-3.5 py-3 font-poppins text-ink"
              />
              <View className="flex-row gap-2">
                <Button title="Cancel" variant="secondary" onPress={() => setAdding(false)} className="flex-1" />
                <Button title="Add and choose" onPress={create} disabled={!name.trim()} className="flex-1" />
              </View>
            </View>
          ) : (
            <Button title="+ Add a new customer" variant="secondary" onPress={() => { setAdding(true); setName(query.trim()); }} />
          )}
        </View>

        <FlatList
          data={shown}
          keyExtractor={(c) => c.id}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="px-4 pt-3 pb-8 gap-2"
          ListEmptyComponent={<T className="text-center text-stone-400 py-8">No customers yet. Add one above.</T>}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                onPick({ id: item.id, name: item.name });
                onClose();
              }}
              className="bg-white border border-stone-200 rounded-2xl px-4 py-3 flex-row items-center active:bg-stone-100"
            >
              <View className="flex-1">
                <T weight="semibold">{item.name}</T>
                {item.phone ? <T className="text-xs text-stone-500">{item.phone}</T> : null}
              </View>
              {item.owedCents > 0 ? (
                <T weight="semibold" className="text-brand-700">
                  owes {formatMoney(item.owedCents)}
                </T>
              ) : null}
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

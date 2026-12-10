import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, T } from '@/components/ui';
import { useSession } from '@/lib/session';

const TYPES: { value: string; label: string }[] = [
  { value: 'BUTCHERY', label: '🥩 Butchery' },
  { value: 'FISH', label: '🐟 Fish' },
  { value: 'CEREALS', label: '🌾 Cereals' },
  { value: 'GROCERY', label: '🍅 Groceries' },
  { value: 'LAUNDRY', label: '🧺 Laundry' },
  { value: 'GAS', label: '🔥 Gas' },
  { value: 'OTHER', label: '🛒 Other' },
];

/** Sign up, step 3 of 3: the shop. Its phone number is printed on receipts. The tabs open when this is done. */
export default function ShopSetup() {
  const { createShop, logout, session } = useSession();
  const insets = useSafeAreaInsets();
  const [shopType, setShopType] = useState('BUTCHERY');
  const [shopName, setShopName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = shopName.trim().length >= 2 && location.trim().length >= 2 && phone.replace(/\D/g, '').length >= 9;

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await createShop({
        shopType,
        shopName: shopName.trim(),
        branchName: branchName.trim() || undefined,
        location: location.trim(),
        phone: phone.trim(),
      });
      // the app opens the tabs by itself
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the shop');
    } finally {
      setBusy(false);
    }
  }

  const input = 'bg-white border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3.5 text-base font-poppins text-ink';
  const label = 'text-sm mb-1.5 mt-4';

  return (
    <KeyboardAvoidingView className="flex-1 bg-paper" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }} className="px-6">
        <T className="text-xs text-stone-500">Step 3 of 3</T>
        <T weight="bold" className="text-2xl mt-1">
          Set up your shop
        </T>
        <T className="text-stone-500 text-sm mt-1">Hello {session?.user.name.split(' ')[0]}. Tell us about your shop. You can change the details later.</T>

        <T weight="medium" className={label}>
          What do you sell?
        </T>
        <View className="flex-row flex-wrap gap-2">
          {TYPES.map((t) => (
            <Pressable
              key={t.value}
              onPress={() => setShopType(t.value)}
              className={`px-3.5 py-2.5 rounded-full border ${shopType === t.value ? 'bg-brand-600 border-brand-600' : 'bg-white border-stone-300'}`}
            >
              <Text className={`font-poppins text-sm ${shopType === t.value ? 'text-white' : 'text-ink'}`}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
        <T className="text-xs text-stone-500 mt-1.5">
          {shopType === 'OTHER' ? 'You will add your own items and prices right after.' : 'We list common items for you. You set the price of each one before it can be sold.'}
        </T>

        <T weight="medium" className={label}>
          Shop name
        </T>
        <TextInput value={shopName} onChangeText={setShopName} placeholder="e.g. Mama Achieng Butchery" placeholderTextColor="#A8A29E" maxLength={60} className={input} />

        <T weight="medium" className={label}>
          Branch name
        </T>
        <TextInput value={branchName} onChangeText={setBranchName} placeholder="Main branch" placeholderTextColor="#A8A29E" maxLength={60} className={input} />
        <T className="text-xs text-stone-500 mt-1.5">Your first branch. Leave it empty to call it Main branch.</T>

        <T weight="medium" className={label}>
          Town or area
        </T>
        <TextInput value={location} onChangeText={setLocation} placeholder="e.g. Homa Bay town" placeholderTextColor="#A8A29E" maxLength={80} className={input} />

        <T weight="medium" className={label}>
          Shop phone number
        </T>
        <TextInput value={phone} onChangeText={setPhone} placeholder="07XX XXX XXX" placeholderTextColor="#A8A29E" keyboardType="phone-pad" className={input} />
        <T className="text-xs text-stone-500 mt-1.5">Printed on every receipt, so customers can reach you.</T>

        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3 mt-4">
            <T className="text-red-800 text-sm">{error}</T>
          </View>
        ) : null}

        <Button title="Create my shop" onPress={submit} loading={busy} disabled={!ready} className="mt-6" />
        <Pressable onPress={() => void logout()} className="mt-5 self-center" hitSlop={8}>
          <T className="text-stone-500 text-sm">Sign out</T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

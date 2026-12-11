import { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Pill, T } from '@/components/ui';
import { getReceipt } from '@/lib/db';
import { receiptText, WIDTH_58MM } from '@/lib/receipt';
import { getPrinter, shareReceipt } from '@/lib/printer';
import { useSession } from '@/lib/session';

type Loaded = NonNullable<Awaited<ReturnType<typeof getReceipt>>>;

export default function ReceiptScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { dataVersion } = useSession();
  const [receipt, setReceipt] = useState<Loaded | null>(null);
  const [printing, setPrinting] = useState(false);

  // Reloads when a sync finishes, so the "Waiting" label flips to "Uploaded" while you watch
  useEffect(() => {
    if (id) getReceipt(id).then(setReceipt);
  }, [id, dataVersion]);

  async function reprint() {
    if (!receipt) return;
    setPrinting(true);
    try {
      await getPrinter().print(receipt);
      Alert.alert('Sent to printer', getPrinter().simulated ? 'Demo mode: no real printer is connected yet.' : 'Receipt printed.');
    } catch (e) {
      Alert.alert('Could not print', e instanceof Error ? e.message : 'Check the printer and try again.');
    } finally {
      setPrinting(false);
    }
  }

  const status = receipt?.status;

  return (
    <View className="flex-1 bg-stone-200" style={{ paddingTop: Math.max(insets.top, 12) }}>
      <ScrollView contentContainerClassName="px-4 pb-6 items-center">
        {fresh === '1' ? (
          <View className="bg-emerald-600 rounded-xl px-4 py-3 mb-4 self-stretch">
            <T weight="semibold" className="text-white text-center">
              ✓ Sale complete
            </T>
          </View>
        ) : null}

        {receipt ? (
          <>
            {/* the receipt as it would come out of a 58mm thermal printer */}
            <View className="bg-surface px-4 py-5 rounded-md shadow-sm" style={{ elevation: 2 }}>
              <Text
                selectable
                className="font-receipt text-ink"
                style={{ fontSize: 13, lineHeight: 19, letterSpacing: 0 }}
              >
                {receiptText(receipt, WIDTH_58MM)}
              </Text>
            </View>

            <View className="mt-4 items-center gap-1">
              <Pill
                label={status === 'SYNCED' ? 'Uploaded to the cloud' : status === 'PENDING' ? 'Saved on phone, waiting to upload' : 'Needs attention'}
                tone={status === 'SYNCED' ? 'green' : status === 'PENDING' ? 'amber' : 'red'}
              />
              {status === 'REJECTED' && receipt.error ? (
                <T className="text-xs text-red-700 text-center mt-1">{receipt.error}</T>
              ) : null}
            </View>
          </>
        ) : (
          <T className="text-stone-500 mt-10">Loading receipt…</T>
        )}
      </ScrollView>

      <View className="px-4 pt-3 gap-2 bg-surface border-t border-stone-200" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
        <View className="flex-row gap-2">
          <Button title="Print again" variant="secondary" onPress={reprint} loading={printing} disabled={!receipt} className="flex-1" />
          <Button
            title="Share"
            variant="secondary"
            onPress={() => receipt && shareReceipt(receipt)}
            disabled={!receipt}
            className="flex-1"
          />
        </View>
        <Button title={fresh === '1' ? 'New sale' : 'Close'} onPress={() => router.back()} />
      </View>
    </View>
  );
}

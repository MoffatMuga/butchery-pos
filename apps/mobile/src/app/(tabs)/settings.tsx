import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppearanceCard from '@/components/more/AppearanceCard';
import { Button, Card, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { formatDateTime } from '@/lib/receipt';
import { useKeyboardHeight } from '@/lib/keyboard';
import { useSession } from '@/lib/session';
import { getScale } from '@/lib/scale';
import { getPrinter } from '@/lib/printer';
import { BluetoothPrinter, listPairedPrinters, PairedPrinter, saveChosenPrinter } from '@/lib/btprinter';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between py-1.5">
      <T className="text-stone-500 text-sm">{label}</T>
      <T weight="medium" className="text-sm flex-1 text-right ml-4" numberOfLines={2}>
        {value}
      </T>
    </View>
  );
}

export default function Settings() {
  const { session, sync, syncNow, retryRejected, logout } = useSession();
  const kb = useKeyboardHeight();
  const insets = useSafeAreaInsets();
  const [, setTick] = useState(0);
  const [found, setFound] = useState<PairedPrinter[] | null>(null);
  const [looking, setLooking] = useState(false);
  const [testing, setTesting] = useState(false);
  if (!session) return null;

  async function findPrinters() {
    setLooking(true);
    try {
      setFound(await listPairedPrinters());
    } catch (e) {
      Alert.alert('Printer', e instanceof Error ? e.message : 'Could not look for printers.');
    } finally {
      setLooking(false);
    }
  }

  async function choose(p: PairedPrinter) {
    await saveChosenPrinter(p);
    setFound(null);
    setTick((n) => n + 1);
    testPrint();
  }

  async function forgetPrinter() {
    await saveChosenPrinter(null);
    setTick((n) => n + 1);
  }

  async function testPrint() {
    const p = getPrinter();
    if (!(p instanceof BluetoothPrinter)) {
      Alert.alert('No printer chosen', 'Tap "Find printer" first.');
      return;
    }
    setTesting(true);
    try {
      await p.printTest(session!.businessName);
    } catch (e) {
      Alert.alert('Could not print', e instanceof Error ? e.message : 'Check the printer and try again.');
    } finally {
      setTesting(false);
    }
  }


  function confirmLogout() {
    const waiting = sync.pending + sync.rejected;
    Alert.alert(
      'Sign out?',
      waiting > 0
        ? `${waiting} ${waiting === 1 ? 'sale has' : 'sales have'} not uploaded yet. They stay safe on this phone and upload when you sign back in, but try syncing first.`
        : 'You will need to sign in again.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => logout() },
      ],
    );
  }

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Settings" right={<SyncBadge />} />
      <ScrollView contentContainerClassName="px-4 pb-10 gap-4">
        <Card>
          <T weight="semibold" className="mb-1">
            Account
          </T>
          <Row label="Name" value={session.user.name} />
          <Row label="Role" value={session.user.role === 'OWNER' ? 'Owner' : 'Cashier'} />
          <Row label="Business" value={session.businessName} />
          <Row label="This phone" value={`${session.deviceCode} (receipts start with ${session.deviceCode}-)`} />
        </Card>

        <AppearanceCard />

        <Card>
          <T weight="semibold" className="mb-1">
            Sync
          </T>
          <Row label="Last synced" value={sync.lastSyncAt ? formatDateTime(sync.lastSyncAt) : 'Not yet'} />
          <Row label="Waiting to upload" value={String(sync.pending)} />
          <Row label="Need attention" value={String(sync.rejected)} />
          {sync.error ? (
            <View className="bg-amber-50 border border-amber-200 rounded-xl p-3 mt-2">
              <T className="text-amber-900 text-sm">{sync.error}</T>
            </View>
          ) : null}
          <Button title="Sync now" onPress={syncNow} loading={sync.syncing} className="mt-3" />
          {sync.rejected > 0 ? (
            <Button title="Retry sales that need attention" variant="secondary" onPress={retryRejected} className="mt-2" />
          ) : null}
        </Card>

        <Card>
          <T weight="semibold" className="mb-1">
            Hardware
          </T>
          <Row label="Scale" value={getScale().name} />
          <Row label="Printer" value={getPrinter().simulated ? 'None chosen (receipts show on screen)' : getPrinter().name} />
          <Button title="Find printer" onPress={findPrinters} loading={looking} className="mt-3" />
          {!getPrinter().simulated ? (
            <View className="flex-row gap-2 mt-2">
              <Button title="Print test" variant="secondary" onPress={testPrint} loading={testing} className="flex-1" />
              <Button title="Forget printer" variant="secondary" onPress={forgetPrinter} className="flex-1" />
            </View>
          ) : null}
          {found ? (
            <View className="mt-3 gap-2">
              {found.length === 0 ? (
                <View className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                  <T className="text-amber-900 text-sm">
                    No paired devices yet. Switch the printer on, open the phone&apos;s Bluetooth settings, pair with &quot;P58E&quot; (PIN 0000), then come back and tap Find printer again.
                  </T>
                </View>
              ) : (
                <>
                  <T className="text-xs text-stone-500">Tap your printer:</T>
                  {found.map((p) => (
                    <Pressable key={p.address} onPress={() => choose(p)} className="border border-stone-300 rounded-xl px-3.5 py-3 bg-surface">
                      <T weight="semibold">{p.name}</T>
                      <T className="text-xs text-stone-500">{p.address}</T>
                    </Pressable>
                  ))}
                </>
              )}
              <Pressable onPress={() => Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => Linking.openSettings())} hitSlop={8}>
                <T className="text-sm text-brand-700" weight="medium">
                  Open Bluetooth settings to pair a new printer
                </T>
              </Pressable>
            </View>
          ) : null}
          <T className="text-xs text-stone-500 mt-3">
            Pair the printer once in the phone&apos;s Bluetooth settings (name P58E, PIN 0000). After that, receipts print by themselves when a sale is completed.
          </T>
        </Card>

        <Button title="Sign out" variant="danger" onPress={confirmLogout} />
        <View style={{ height: kb }} />
      </ScrollView>
    </View>
  );
}

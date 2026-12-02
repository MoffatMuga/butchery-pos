import { Alert, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { formatDateTime } from '@/lib/receipt';
import { useKeyboardHeight } from '@/lib/keyboard';
import { useSession } from '@/lib/session';
import { getScale } from '@/lib/scale';
import { getPrinter } from '@/lib/printer';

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
  if (!session) return null;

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
          <Row label="Printer" value={getPrinter().name} />
          <T className="text-xs text-stone-500 mt-2">
            The demo scale and printer are simulated. A real Bluetooth scale and thermal printer plug in here later without changing the rest of the app.
          </T>
        </Card>

        <Button title="Sign out" variant="danger" onPress={confirmLogout} />
        <View style={{ height: kb }} />
      </ScrollView>
    </View>
  );
}

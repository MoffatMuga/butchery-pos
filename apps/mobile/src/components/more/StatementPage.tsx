import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import RangeCalendar from '@/components/RangeCalendar';
import BranchBar from '@/components/BranchBar';
import { Button, Card, ScreenHeader, T } from '@/components/ui';
import { api } from '@/lib/api';
import { localDateKey } from '@/lib/dayclose';
import { useSession } from '@/lib/session';

const DAY_MS = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const addDays = (d: string, n: number) => new Date(ms(d) + n * DAY_MS).toISOString().slice(0, 10);

function presets(today: string) {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const monthStart = `${today.slice(0, 7)}-01`;
  const lastEnd = addDays(monthStart, -1);
  return [
    { label: 'Today', from: today, to: today },
    { label: 'Yesterday', from: addDays(today, -1), to: addDays(today, -1) },
    { label: 'This week', from: addDays(today, -weekday), to: today },
    { label: 'Last 7 days', from: addDays(today, -6), to: today },
    { label: 'This month', from: monthStart, to: today },
    { label: 'Last month', from: `${lastEnd.slice(0, 7)}-01`, to: lastEnd },
  ];
}

const nice = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return `${day} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`;
};

/** Owner only: pick a period and get a PDF statement to open, print or send on WhatsApp. Needs internet. */
export default function StatementPage() {
  const insets = useSafeAreaInsets();
  const { session, branchSel } = useSession();
  const today = localDateKey();
  const list = useMemo(() => presets(today), [today]);
  const [from, setFrom] = useState(list[4].from);
  const [to, setTo] = useState(list[4].to);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = (ms(to) - ms(from)) / DAY_MS + 1;
  const tooLong = days > 366;

  async function make() {
    if (!session || tooLong) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.statement(session.apiUrl, session.token, from, to, branchSel);
      const uri = `${FileSystem.cacheDirectory}${res.filename}`;
      await FileSystem.writeAsStringAsync(uri, res.base64, { encoding: FileSystem.EncodingType.Base64 });
      if (!(await Sharing.isAvailableAsync())) throw new Error('This phone cannot open or share files from here.');
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Statement' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the statement. You need internet for this.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Statements" subtitle="Sales, expenses and cash counts as a PDF" />
      <BranchBar />
      <ScrollView contentContainerClassName="px-4 pb-10 gap-3">
        <Card>
          <T weight="semibold" className="mb-2">Quick choices</T>
          <View className="flex-row flex-wrap gap-2">
            {list.map((p) => {
              const on = p.from === from && p.to === to;
              return (
                <Pressable key={p.label} onPress={() => { setFrom(p.from); setTo(p.to); }} className={`rounded-full border px-4 py-2 ${on ? 'bg-brand-600 border-brand-600' : 'bg-surface border-stone-300'}`}>
                  <T weight="semibold" className={`text-sm ${on ? 'text-white' : 'text-ink'}`}>{p.label}</T>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card>
          <T weight="semibold" className="mb-2">Or pick the dates</T>
          <RangeCalendar from={from} to={to} max={today} onChange={(f, t) => { setFrom(f); setTo(t); }} />
        </Card>

        <Card>
          <T className="text-sm text-stone-500">Statement for</T>
          <T weight="bold" className="text-lg">{from === to ? nice(from) : `${nice(from)} to ${nice(to)}`}</T>
          <T className="text-xs text-stone-500 mb-3">{days} {days === 1 ? 'day' : 'days'}</T>
          {tooLong ? <T className="text-sm text-red-700 mb-2">Pick a period of one year or less.</T> : null}
          {error ? (
            <View className="rounded-xl border border-red-200 bg-red-50 p-3 mb-3">
              <T className="text-sm text-red-800">{error}</T>
            </View>
          ) : null}
          <Button title={busy ? 'Preparing…' : 'Create PDF'} onPress={make} loading={busy} disabled={busy || tooLong} />
          <T className="text-xs text-stone-500 mt-3">After it is made you can open it, print it, or send it on WhatsApp or email.</T>
        </Card>
      </ScrollView>
    </View>
  );
}

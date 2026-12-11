import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Pill, ScreenHeader, T } from '@/components/ui';
import { api, SupportContact, TicketView } from '@/lib/api';
import { useSession } from '@/lib/session';
import TI from '@/components/TI';
import { useTheme } from '@/lib/theme';

const input = 'bg-surface border border-stone-300 focus:border-brand-600 rounded-xl px-4 py-3 text-base font-poppins text-ink';

const CATEGORIES: { value: string; label: string }[] = [
  { value: 'GENERAL', label: 'Question' },
  { value: 'BILLING', label: 'Payment' },
  { value: 'PRINTER', label: 'Printer or scale' },
  { value: 'BUG', label: 'Something broke' },
  { value: 'IDEA', label: 'Idea' },
];

const TONE: Record<TicketView['status'], 'amber' | 'green' | 'gray'> = { OPEN: 'amber', ANSWERED: 'green', CLOSED: 'gray' };
const STATUS_LABEL: Record<TicketView['status'], string> = { OPEN: 'Waiting for reply', ANSWERED: 'Answered', CLOSED: 'Closed' };

/** Owner only: write to the Kilo Pay team. Needs internet. A reply shows up here (and by email). */
export default function HelpPage() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const [contact, setContact] = useState<SupportContact | null>(null);
  const [tickets, setTickets] = useState<TicketView[] | null>(null);
  const [category, setCategory] = useState('GENERAL');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    try {
      const [c, t] = await Promise.all([api.supportContact(session.apiUrl, session.token), api.tickets(session.apiUrl, session.token)]);
      setContact(c);
      setTickets(t);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load. You need internet for this page.');
    }
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send() {
    if (!session) return;
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      await api.createTicket(session.apiUrl, session.token, { category, subject: subject.trim(), message: message.trim() });
      setSubject('');
      setMessage('');
      setSent(true);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const shop = session?.businessName ?? '';

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Help" subtitle="Write to the Kilo Pay team" />
      <ScrollView contentContainerClassName="px-4 pb-24 gap-2" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {contact && (contact.whatsapp || contact.phone) ? (
          <Card>
            <T weight="semibold" className="mb-2">
              Need an answer fast?
            </T>
            <View className="flex-row gap-2">
              {contact.whatsapp ? (
                <View className="flex-1">
                  <Button
                    title="WhatsApp"
                    variant="secondary"
                    onPress={() => Linking.openURL(`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(`Hello, I am ${session?.user.name} from ${shop}. `)}`)}
                  />
                </View>
              ) : null}
              {contact.phone ? (
                <View className="flex-1">
                  <Button title="Call" variant="secondary" onPress={() => Linking.openURL(`tel:${contact.phone}`)} />
                </View>
              ) : null}
            </View>
          </Card>
        ) : null}

        <Card>
          <T weight="semibold" className="mb-2">
            Send a request
          </T>
          <View className="flex-row flex-wrap gap-2 mb-2">
            {CATEGORIES.map((c) => (
              <Pressable key={c.value} onPress={() => setCategory(c.value)} className={`rounded-full border px-3.5 py-2 ${category === c.value ? 'bg-brand-600 border-brand-600' : 'bg-surface border-stone-300'}`}>
                <T className={`text-sm ${category === c.value ? 'text-white' : 'text-ink'}`}>{c.label}</T>
              </Pressable>
            ))}
          </View>
          <TI value={subject} onChangeText={setSubject} placeholder="Short title" maxLength={80} className={input} />
          <TI
            value={message}
            onChangeText={setMessage}
            placeholder="Tell us what happened, or what you need"
            multiline
            maxLength={2000}
            textAlignVertical="top"
            className={`${input} mt-2 h-32`}
          />
          <T className="text-xs text-stone-500 mt-1.5">We reply here and by email. Your shop name and phone are sent with it.</T>
          {sent ? (
            <View className="bg-green-50 border border-green-200 rounded-xl p-3 mt-3">
              <T className="text-green-900 text-sm">Sent. We will reply here and by email.</T>
            </View>
          ) : null}
          {error ? (
            <View className="bg-red-50 border border-red-200 rounded-xl p-3 mt-3">
              <T className="text-red-800 text-sm">{error}</T>
            </View>
          ) : null}
          <Button title="Send" onPress={send} loading={busy} disabled={subject.trim().length < 3 || message.trim().length < 10} className="mt-3" />
        </Card>

        <T weight="semibold" className="text-sm text-stone-600 mt-2">
          Your requests
        </T>
        {tickets === null && !error ? <T className="text-stone-500 text-sm text-center mt-2">Loading…</T> : null}
        {tickets?.length === 0 ? <T className="text-stone-500 text-sm">Nothing yet.</T> : null}
        {tickets?.map((t) => (
          <Card key={t.id}>
            <View className="flex-row items-center justify-between">
              <T weight="semibold" className="flex-1 pr-2">
                {t.subject}
              </T>
              <Pill label={STATUS_LABEL[t.status]} tone={TONE[t.status]} />
            </View>
            <T className="text-sm text-stone-600 mt-1">{t.message}</T>
            {t.reply ? (
              <View className="bg-brand-50 rounded-xl p-3 mt-2">
                <View className="flex-row items-center gap-1.5 mb-1">
                  <Ionicons name="chatbubble-ellipses-outline" size={14} color={c.brand} />
                  <T weight="semibold" className="text-xs text-brand-700">
                    Reply from Kilo Pay
                  </T>
                </View>
                <T className="text-sm" selectable>
                  {t.reply}
                </T>
              </View>
            ) : null}
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

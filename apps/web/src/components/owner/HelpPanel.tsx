'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, EmptyState, inputCls, labelCls, Notice, Pill, SectionTitle } from '@/components/ui';
import { call } from '@/lib/client';
import { fmtDateTime } from '@/lib/format';
import type { SupportContact, TicketView } from '@/lib/types';

const CATEGORIES = [
  { value: 'GENERAL', label: 'Question' },
  { value: 'BILLING', label: 'Payment' },
  { value: 'PRINTER', label: 'Printer or scale' },
  { value: 'BUG', label: 'Something broke' },
  { value: 'IDEA', label: 'Idea' },
];
const TONE = { OPEN: 'amber', ANSWERED: 'green', CLOSED: 'gray' } as const;
const LABEL = { OPEN: 'Waiting for reply', ANSWERED: 'Answered', CLOSED: 'Closed' } as const;

export default function HelpPanel({ contact, tickets, shopName }: { contact: SupportContact | null; tickets: TicketView[]; shopName: string }) {
  const router = useRouter();
  const [category, setCategory] = useState('GENERAL');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      await call('POST', 'support/tickets', { category, subject, message });
      setSubject('');
      setMessage('');
      setSent(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {contact && (contact.whatsapp || contact.phone || contact.email) ? (
        <Card className="mb-4 p-5">
          <h2 className="mb-3 text-base font-semibold">Need an answer fast?</h2>
          <div className="flex flex-wrap gap-2">
            {contact.whatsapp ? (
              <a className={btnCls('secondary')} href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(`Hello, I am from ${shopName}. `)}`} target="_blank" rel="noreferrer">WhatsApp</a>
            ) : null}
            {contact.phone ? <a className={btnCls('secondary')} href={`tel:${contact.phone}`}>Call</a> : null}
            {contact.email ? <a className={btnCls('secondary')} href={`mailto:${contact.email}`}>Email</a> : null}
          </div>
        </Card>
      ) : null}

      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold">Send a request</h2>
        <form onSubmit={send} className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button key={c.value} type="button" onClick={() => setCategory(c.value)} aria-pressed={category === c.value}
                className={`rounded-full border px-3.5 py-1.5 text-sm ${category === c.value ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 bg-surface text-ink'}`}>
                {c.label}
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="tsub" className={labelCls}>Short title</label>
            <input id="tsub" className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)} required minLength={3} maxLength={80} />
          </div>
          <div>
            <label htmlFor="tmsg" className={labelCls}>Tell us what happened, or what you need</label>
            <textarea id="tmsg" className={`${inputCls} h-32`} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={10} maxLength={2000} />
          </div>
          <p className="text-xs text-stone-500">We reply here and by email. Your shop name and phone are sent with it.</p>
          {sent ? <Notice tone="success">Sent. We will reply here and by email.</Notice> : null}
          {error ? <Notice tone="error">{error}</Notice> : null}
          <button type="submit" disabled={busy || subject.trim().length < 3 || message.trim().length < 10} className={btnCls('primary')}>{busy ? 'Sending…' : 'Send'}</button>
        </form>
      </Card>

      <SectionTitle>Your requests</SectionTitle>
      <Card className="overflow-hidden">
        {tickets.length === 0 ? (
          <EmptyState title="Nothing yet" hint="Your requests and our replies show up here." />
        ) : (
          <ul className="divide-y divide-stone-100">
            {tickets.map((t) => (
              <li key={t.id} className="space-y-1 px-5 py-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{t.subject}</span>
                  <Pill tone={TONE[t.status]}>{LABEL[t.status]}</Pill>
                </div>
                <p className="text-stone-600">{t.message}</p>
                <p className="text-xs text-stone-400">{fmtDateTime(t.createdAt)}</p>
                {t.reply ? (
                  <div className="mt-2 rounded-xl bg-brand-50 p-3">
                    <p className="mb-1 text-xs font-semibold text-brand-700">Reply from Kilo Pay</p>
                    <p className="whitespace-pre-wrap">{t.reply}</p>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

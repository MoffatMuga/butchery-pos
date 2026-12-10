'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, EmptyState, inputCls, Notice, Pill } from '@/components/ui';
import { call } from '@/lib/client';
import { fmtDateTime } from '@/lib/format';
import type { AdminTicket } from '@/lib/types';

const TONE = { OPEN: 'amber', ANSWERED: 'green', CLOSED: 'gray' } as const;

function Row({ t }: { t: AdminTicket }) {
  const router = useRouter();
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(close: boolean) {
    setBusy(true);
    setError(null);
    try {
      await call('POST', `support/admin/${t.id}/reply`, { reply, close });
      setReply('');
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="space-y-2 px-5 py-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-medium">{t.subject}</span> <span className="text-xs text-stone-500">· {t.category}</span>
        </div>
        <Pill tone={TONE[t.status]}>{t.status}</Pill>
      </div>
      <p className="text-xs text-stone-500">
        {t.businessName} · {t.ownerName}{t.ownerEmail ? ` · ${t.ownerEmail}` : ''}{t.businessPhone ? ` · ${t.businessPhone}` : ''} · {fmtDateTime(t.createdAt)}
      </p>
      <p className="whitespace-pre-wrap">{t.message}</p>
      {t.reply ? (
        <div className="rounded-xl bg-brand-50 p-3">
          <p className="mb-1 text-xs font-semibold text-brand-700">Your reply</p>
          <p className="whitespace-pre-wrap">{t.reply}</p>
        </div>
      ) : null}
      {t.status !== 'CLOSED' ? (
        <div className="space-y-2">
          <textarea className={`${inputCls} h-20`} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply" maxLength={2000} />
          {error ? <Notice tone="error">{error}</Notice> : null}
          <div className="flex gap-2">
            <button disabled={busy || !reply.trim()} className={btnCls('primary', true)} onClick={() => send(false)}>Reply</button>
            <button disabled={busy || !reply.trim()} className={btnCls('secondary', true)} onClick={() => send(true)}>Reply and close</button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

export default function SupportInbox({ rows }: { rows: AdminTicket[] }) {
  return (
    <Card className="overflow-hidden">
      {rows.length === 0 ? <EmptyState title="No requests" hint="When an owner writes to you from Help, it appears here." /> : <ul className="divide-y divide-stone-100">{rows.map((t) => <Row key={t.id} t={t} />)}</ul>}
    </Card>
  );
}

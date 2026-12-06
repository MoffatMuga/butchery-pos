'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';

/** Confirm (or change) the email used to reset a forgotten password. */
export default function EmailCard({ email, confirmed }: { email: string | null; confirmed: boolean }) {
  const router = useRouter();
  const [addr, setAddr] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' });
    } finally {
      setBusy(false);
    }
  }

  const sendCode = () =>
    run(async () => {
      const r = await call<{ email?: string; alreadyConfirmed?: boolean }>('POST', 'auth/email/send-code', addr.trim() ? { email: addr.trim().toLowerCase() } : {});
      if (r.alreadyConfirmed) return router.refresh();
      setSent(true);
      setMsg({ ok: true, text: `We sent a 6-digit code to ${r.email ?? email}. Check spam too.` });
      router.refresh();
    });

  const confirmCode = () =>
    run(async () => {
      await call('POST', 'auth/email/verify', { code: code.trim() });
      setSent(false);
      setCode('');
      setMsg({ ok: true, text: 'Your email is confirmed.' });
      router.refresh();
    });

  return (
    <Card className="max-w-3xl p-5">
      {confirmed ? (
        <p className="text-sm text-green-800">{email} is confirmed. You can reset your password with it.</p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-stone-600">{email ? `${email} is not confirmed yet.` : 'No email yet.'} You need a confirmed email to reset a forgotten password.</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label htmlFor="eaddr" className={labelCls}>{email ? 'Change email (optional)' : 'Your email'}</label>
              <input id="eaddr" type="email" className={inputCls} value={addr} onChange={(e) => setAddr(e.target.value)} placeholder={email ?? 'you@gmail.com'} />
            </div>
            <button type="button" disabled={busy || (!email && !addr.trim())} onClick={sendCode} className={btnCls(sent ? 'secondary' : 'primary')}>
              {sent ? 'Send a new code' : 'Send me a code'}
            </button>
          </div>
          {sent ? (
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <label htmlFor="ecode" className={labelCls}>6-digit code</label>
                <input id="ecode" inputMode="numeric" className={inputCls} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" />
              </div>
              <button type="button" disabled={busy || code.length !== 6} onClick={confirmCode} className={btnCls('primary')}>Confirm email</button>
            </div>
          ) : null}
        </div>
      )}
      {msg ? <div className="mt-3"><Notice tone={msg.ok ? 'success' : 'error'}>{msg.text}</Notice></div> : null}
    </Card>
  );
}

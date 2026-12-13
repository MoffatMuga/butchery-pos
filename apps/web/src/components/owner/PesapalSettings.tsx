'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import type { PesapalConfigView } from '@/lib/types';
import Select from '@/components/Select';

export default function PesapalSettings({ config }: { config: PesapalConfigView }) {
  const router = useRouter();
  const [env, setEnv] = useState<'SANDBOX' | 'PRODUCTION'>(config.env ?? 'PRODUCTION');
  const [consumerKey, setConsumerKey] = useState('');
  const [consumerSecret, setConsumerSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      await call('PUT', 'pesapal/config', {
        env,
        ...(consumerKey ? { consumerKey } : {}),
        ...(consumerSecret ? { consumerSecret } : {}),
      });
      const test = await call<{ ok: boolean; message: string }>('POST', 'pesapal/config/test');
      setConsumerKey('');
      setConsumerSecret('');
      if (test.ok) setSaved(`Saved. ${test.message}`);
      else setError(`Saved, but the connection check failed: ${test.message}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  const keep = config.hasSecrets ? 'Leave empty to keep the saved one' : '';

  return (
    <Card className="p-5">
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="penv" className={labelCls}>
            Pesapal environment
          </label>
          <Select id="penv" className={inputCls} value={env} onChange={(e) => setEnv(e.target.value as 'SANDBOX' | 'PRODUCTION')}>
            <option value="PRODUCTION">Live (real money)</option>
            <option value="SANDBOX">Sandbox (testing)</option>
          </Select>
        </div>
        <div>
          <label htmlFor="pkey" className={labelCls}>
            Consumer key
          </label>
          <input id="pkey" type="password" autoComplete="off" className={inputCls} value={consumerKey} onChange={(e) => setConsumerKey(e.target.value)} placeholder={keep} required={!config.hasSecrets} />
        </div>
        <div>
          <label htmlFor="psecret" className={labelCls}>
            Consumer secret
          </label>
          <input id="psecret" type="password" autoComplete="off" className={inputCls} value={consumerSecret} onChange={(e) => setConsumerSecret(e.target.value)} placeholder={keep} required={!config.hasSecrets} />
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy} className={btnCls('primary')}>
            {busy ? 'Saving and checking…' : 'Save and check connection'}
          </button>
          <p className="mt-2 text-xs text-stone-500">Keys are stored encrypted and never shown again. Sandbox keys only work with Sandbox selected, and live keys with Live.</p>
        </div>
      </form>
      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
      {saved ? <div className="mt-4"><Notice tone="success">{saved}</Notice></div> : null}
    </Card>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import type { MpesaConfigView } from '@/lib/types';
import Select from '@/components/Select';

export default function MpesaSettings({ config }: { config: MpesaConfigView }) {
  const router = useRouter();
  const [type, setType] = useState<'PAYBILL' | 'TILL'>(config.type ?? 'TILL');
  const [shortcode, setShortcode] = useState(config.shortcode ?? '');
  const [tillNumber, setTillNumber] = useState(config.tillNumber ?? '');
  const [env, setEnv] = useState<'SANDBOX' | 'PRODUCTION'>(config.env ?? 'PRODUCTION');
  const [passkey, setPasskey] = useState('');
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
      await call('PUT', 'mpesa/config', {
        type,
        shortcode,
        env,
        ...(type === 'TILL' ? { tillNumber } : {}),
        ...(passkey ? { passkey } : {}),
        ...(consumerKey ? { consumerKey } : {}),
        ...(consumerSecret ? { consumerSecret } : {}),
      });
      const test = await call<{ ok: boolean; message: string }>('POST', 'mpesa/config/test');
      setPasskey('');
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
        <div>
          <label htmlFor="mtype" className={labelCls}>
            Customers pay to a
          </label>
          <Select id="mtype" className={inputCls} value={type} onChange={(e) => setType(e.target.value as 'PAYBILL' | 'TILL')}>
            <option value="TILL">Till number (Buy Goods)</option>
            <option value="PAYBILL">Paybill</option>
          </Select>
        </div>
        <div>
          <label htmlFor="menv" className={labelCls}>
            Safaricom environment
          </label>
          <Select id="menv" className={inputCls} value={env} onChange={(e) => setEnv(e.target.value as 'SANDBOX' | 'PRODUCTION')}>
            <option value="PRODUCTION">Production (real money)</option>
            <option value="SANDBOX">Sandbox (testing)</option>
          </Select>
        </div>
        <div>
          <label htmlFor="mshort" className={labelCls}>
            {type === 'TILL' ? 'Store number (head office)' : 'Paybill number'}
          </label>
          <input id="mshort" inputMode="numeric" className={inputCls} value={shortcode} onChange={(e) => setShortcode(e.target.value)} required />
        </div>
        {type === 'TILL' ? (
          <div>
            <label htmlFor="mtill" className={labelCls}>
              Till number
            </label>
            <input id="mtill" inputMode="numeric" className={inputCls} value={tillNumber} onChange={(e) => setTillNumber(e.target.value)} required />
          </div>
        ) : null}
        <div className="sm:col-span-2">
          <label htmlFor="mpass" className={labelCls}>
            Passkey
          </label>
          <input id="mpass" type="password" autoComplete="off" className={inputCls} value={passkey} onChange={(e) => setPasskey(e.target.value)} placeholder={keep} required={!config.hasSecrets} />
        </div>
        <div>
          <label htmlFor="mkey" className={labelCls}>
            Consumer key
          </label>
          <input id="mkey" type="password" autoComplete="off" className={inputCls} value={consumerKey} onChange={(e) => setConsumerKey(e.target.value)} placeholder={keep} required={!config.hasSecrets} />
        </div>
        <div>
          <label htmlFor="msecret" className={labelCls}>
            Consumer secret
          </label>
          <input id="msecret" type="password" autoComplete="off" className={inputCls} value={consumerSecret} onChange={(e) => setConsumerSecret(e.target.value)} placeholder={keep} required={!config.hasSecrets} />
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy} className={btnCls('primary')}>
            {busy ? 'Saving and checking…' : 'Save and check connection'}
          </button>
          <p className="mt-2 text-xs text-stone-500">The passkey and secrets are stored encrypted and are never shown again.</p>
        </div>
      </form>
      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
      {saved ? <div className="mt-4"><Notice tone="success">{saved}</Notice></div> : null}
    </Card>
  );
}

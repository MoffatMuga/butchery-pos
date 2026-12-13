import type { Metadata } from 'next';
import AppearanceCard from '@/components/owner/AppearanceCard';
import ChangePasswordForm from '@/components/owner/ChangePasswordForm';
import DeleteAccountForm from '@/components/owner/DeleteAccountForm';
import EmailCard from '@/components/owner/EmailCard';
import MpesaSettings from '@/components/owner/MpesaSettings';
import PesapalSettings from '@/components/owner/PesapalSettings';
import ShopDetailsForm from '@/components/owner/ShopDetailsForm';
import { Notice, PageHeader, Pill, SectionTitle } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import type { MpesaConfigView, PesapalConfigView, ShopDetails } from '@/lib/types';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const me = await apiSafe<{ email: string | null; emailVerified: boolean }>('/auth/me');
  const [shop, res, pesa] = await Promise.all([apiSafe<ShopDetails>('/shop'), apiSafe<MpesaConfigView>('/mpesa/config'), apiSafe<PesapalConfigView>('/pesapal/config')]);

  return (
    <>
      <PageHeader title="Settings" subtitle="Your shop details and M-Pesa" />

      <SectionTitle>Appearance</SectionTitle>
      <AppearanceCard />

      <SectionTitle>Receipt</SectionTitle>
      {shop.error !== null ? <Notice tone="error">{shop.error}</Notice> : <ShopDetailsForm shop={shop.data} />}

      <SectionTitle>Email</SectionTitle>
      {me.error === null ? <EmailCard email={me.data.email} confirmed={me.data.emailVerified} /> : <Notice tone="error">{me.error}</Notice>}

      <SectionTitle>Password</SectionTitle>
      <ChangePasswordForm />

      <SectionTitle>Danger zone</SectionTitle>
      <DeleteAccountForm />

      <SectionTitle right={pesa.error === null ? pesa.data.configured ? <Pill tone="green">Ready</Pill> : <Pill tone="amber">Not set up</Pill> : null}>
        Pesapal
      </SectionTitle>
      {pesa.error !== null ? (
        <Notice tone="error">{pesa.error}</Notice>
      ) : (
        <div className="max-w-3xl space-y-4">
          {!pesa.data.serverReady ? <Notice tone="warn">The server is not ready to receive Pesapal confirmations yet. Ask the platform admin to finish the setup.</Notice> : null}
          <p className="text-sm text-stone-600">
            Use your own Pesapal account (pesapal.com, then Developers for the consumer key and secret). Cashiers get a &quot;Pesapal&quot; payment option: the customer pays by M-Pesa or card, and the money goes straight to your Pesapal account.
          </p>
          <PesapalSettings config={pesa.data} />
        </div>
      )}

      {res.error === null && !res.data.stkEnabled ? (
        <>
          <SectionTitle>Payments</SectionTitle>
          <Notice tone="info">Customers pay by cash, by M-Pesa (the cashier types the code from the customer&apos;s message) or on credit. Sending a payment request to the customer&apos;s phone is switched off for now.</Notice>
        </>
      ) : (
        <>
      <SectionTitle right={res.error === null ? res.data.configured || res.data.mode === 'mock' ? <Pill tone="green">Ready</Pill> : <Pill tone="amber">Not set up</Pill> : null}>
        M-Pesa
      </SectionTitle>
      {res.error !== null ? (
        <Notice tone="error">{res.error}</Notice>
      ) : (
        <div className="space-y-4">
          {res.data.mode === 'mock' ? (
            <Notice tone="info">
              This server is in <strong>demo mode</strong>: cashiers can try the M-Pesa flow, and every request succeeds after a few seconds (a phone number ending in 00 plays a cancelled payment). No real money moves. The platform admin switches on live mode.
            </Notice>
          ) : !res.data.callbackReady ? (
            <Notice tone="warn">The server is not ready to receive Safaricom confirmations yet. Ask the platform admin to finish the live M-Pesa setup.</Notice>
          ) : null}
          <div className="max-w-3xl">
            <p className="mb-4 text-sm text-stone-600">
              Get these from the Safaricom Daraja portal (developer.safaricom.co.ke) for your own till or paybill. Money goes straight into your account; the platform never touches it.
            </p>
            <MpesaSettings config={res.data} />
          </div>
        </div>
      )}
        </>
      )}
    </>
  );
}

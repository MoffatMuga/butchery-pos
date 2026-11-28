import type { Metadata } from 'next';
import LegalPage, { Contact } from '@/components/legal/LegalPage';

export const metadata: Metadata = { title: 'Privacy policy' };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="28 November 2026">
      <p>
        This app helps shops weigh and sell goods, print receipts and keep track of stock and cash. This page explains what information it
        keeps, why, and what you can ask us to do with it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account details:</strong> your name, phone number (used to sign in), shop name, shop type, and a password that we store only in
          scrambled (hashed) form.
        </li>
        <li>
          <strong>Shop records you enter:</strong> products and prices, sales and receipts, stock movements, expenses, cash counts, and your shop's
          phone number, address and receipt message.
        </li>
        <li>
          <strong>Your customers' details, if you use credit sales:</strong> a name, an optional phone number, and what they owe. You are
          responsible for having a good reason to keep these and for telling your customers.
        </li>
        <li>
          <strong>M-Pesa details, if you switch them on:</strong> your paybill or till number and your Safaricom API keys (stored encrypted), and the
          payment confirmations Safaricom sends back.
        </li>
        <li>
          <strong>Technical information:</strong> a random device identifier and the device name, so receipts from different phones never clash. A
          record of important actions (such as price changes and sign-ins) is kept so the owner can see who did what.
        </li>
      </ul>
      <p>We do not collect your location, contacts, photos or microphone. We do not show advertising and we do not sell your data.</p>

      <h2>Why we use it</h2>
      <p>
        Only to run the service for you: to let you and your cashiers sign in, record sales, show the owner reports, print receipts, and, when asked,
        request M-Pesa payments. We may contact you about your account or your subscription.
      </p>

      <h2>Who can see it</h2>
      <ul>
        <li>The owner of a shop sees all of that shop's records. A cashier sees what they need to sell and their own sales.</li>
        <li>The platform administrator can see account and sales information in order to give support and manage subscriptions.</li>
        <li>
          Our hosting providers store the data on our behalf (a managed database and server). They may only use it to provide the hosting. We share
          information with the authorities only when the law requires it.
        </li>
      </ul>

      <h2>How we protect it</h2>
      <p>
        Connections are encrypted (HTTPS). Passwords are hashed, sensitive keys are encrypted, sign-in is limited after repeated wrong attempts, and
        every shop can only reach its own records. No system is perfectly secure, so please choose a strong password and do not share it.
      </p>

      <h2>How long we keep it</h2>
      <p>
        For as long as your account exists, because your sales and stock history is the point of the service. If you stop using it, you can ask for
        your account and records to be deleted.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask to see the information we hold about you, to correct it, or to delete it. To delete your account and shop records, see{' '}
        <a className="text-brand-700 underline" href="/delete-account">
          how to delete your account
        </a>
        . In Kenya these rights come from the Data Protection Act, 2019, and you may also complain to the Office of the Data Protection
        Commissioner.
      </p>

      <h2>Children</h2>
      <p>This service is for businesses and is not meant for people under 18.</p>

      <h2>Contact</h2>
      <p>
        Questions about your information: <Contact />.
      </p>
    </LegalPage>
  );
}

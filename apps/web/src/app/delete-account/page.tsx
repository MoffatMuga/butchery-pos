import type { Metadata } from 'next';
import LegalPage, { Contact } from '@/components/legal/LegalPage';

export const metadata: Metadata = { title: 'Delete your account' };

export default function DeleteAccountPage() {
  return (
    <LegalPage title="Delete your account" updated="28 November 2026">
      <p>You can ask us to delete your account and your shop's records at any time.</p>

      <h2>How to ask</h2>
      <ul>
        <li>
          Contact <Contact /> from the phone number you use to sign in, and say <strong>"Delete my account"</strong>, with your shop name.
        </li>
        <li>We will check that the request really comes from the owner before we act.</li>
      </ul>

      <h2>What happens</h2>
      <ul>
        <li>Within 30 days we delete your account, your cashiers' accounts, and your shop's products, sales, stock, expenses, customers and cash counts.</li>
        <li>Deletion cannot be undone. Ask us for a copy of your records first if you want to keep one.</li>
        <li>We may keep the minimum we are required by law to keep, for example payment confirmations.</li>
      </ul>

      <p>If you only want to stop a cashier, you can switch them off yourself under Team, without deleting anything.</p>
    </LegalPage>
  );
}

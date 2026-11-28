import type { Metadata } from 'next';
import LegalPage, { Contact } from '@/components/legal/LegalPage';

export const metadata: Metadata = { title: 'Terms of use' };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="28 November 2026">
      <p>By creating an account or using the app you agree to these terms.</p>

      <h2>The service</h2>
      <p>
        We provide software to record weighed sales, print receipts, track stock, expenses and cash, and (optionally) request M-Pesa payments. The
        service is provided as it is. We work to keep it running and correct, but we cannot promise it will never be interrupted or error-free.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You must give true information and keep your password private. You are responsible for what happens under your account, including what your cashiers do.</li>
        <li>You must use the service lawfully and not try to break into other shops' data or disrupt the service.</li>
      </ul>

      <h2>Your records and your scale</h2>
      <ul>
        <li>The figures in the app are only as good as what is entered. You should check your stock and cash yourself.</li>
        <li>
          Scales used to sell goods must meet Kenyan weights-and-measures rules. The app does not make a scale legal or accurate. That is your
          responsibility.
        </li>
        <li>Prices, taxes and receipts are your responsibility. A receipt from this app is not a tax invoice unless you set up whatever your tax rules require.</li>
      </ul>

      <h2>Free trial and payment</h2>
      <p>
        New accounts get a 14-day free trial. After that, continued use needs a paid subscription, which we will tell you about before it starts. If
        a subscription ends, you have a short grace period; after that your account becomes read-only. Nothing is deleted, and you can renew at any
        time to continue.
      </p>

      <h2>M-Pesa</h2>
      <p>
        If you switch on M-Pesa requests, payments go directly to your own paybill or till through Safaricom. We do not hold your money. We are not
        responsible for Safaricom outages or for payments you have not checked.
      </p>

      <h2>Ending your account</h2>
      <p>
        You can stop at any time and ask us to delete your data. We may suspend an account that breaks these terms or is used to cheat others.
      </p>

      <h2>Limits</h2>
      <p>To the extent the law allows, we are not responsible for lost profits or losses caused by errors in data you entered, by a scale, or by interruptions in the service.</p>

      <h2>Changes and contact</h2>
      <p>
        We may update these terms and will tell you about important changes. Questions: <Contact />.
      </p>
    </LegalPage>
  );
}

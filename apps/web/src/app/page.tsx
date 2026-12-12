import type { Metadata } from 'next';
import Landing from '@/components/landing/Landing';

export const metadata: Metadata = {
  title: { absolute: 'Kilo Pay POS: sales and stock for shops that sell by weight' },
  alternates: { canonical: '/' },
  description: 'A simple till for butcheries, fish sellers, cereal shops and groceries. Sell by weight, print Bluetooth receipts, track stock and customers, and keep selling offline. 7-day free trial.',
};

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.kilopay.co.ke';
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Kilo Pay POS',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Android, Web',
  description: 'A point-of-sale and stock app for shops that sell by weight or count, with Bluetooth receipt printing and offline selling.',
  url: SITE,
  image: `${SITE}/logo-512.png`,
  offers: { '@type': 'Offer', price: '499', priceCurrency: 'KES' },
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Landing />
    </>
  );
}

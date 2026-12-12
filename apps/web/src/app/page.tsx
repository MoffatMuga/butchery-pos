import type { Metadata } from 'next';
import Landing from '@/components/landing/Landing';

export const metadata: Metadata = {
  title: { absolute: 'Kilo Pay POS: sales and stock for shops that sell by weight' },
  description: 'A simple till for butcheries, fish sellers, cereal shops and groceries. Sell by weight, print Bluetooth receipts, track stock and customers, and keep selling offline. 7-day free trial.',
};

export default function Home() {
  return <Landing />;
}

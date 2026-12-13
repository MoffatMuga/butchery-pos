import type { Metadata, Viewport } from 'next';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-700-italic.css';
import '@fontsource/playfair-display/latin-400-italic.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Kilo Pay POS', template: '%s · Kilo Pay POS' },
  description: 'Sales, stock and statistics for butcheries, fish sellers, cereal shops and other shops that sell by weight.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.kilopay.co.ke'),
  applicationName: 'Kilo Pay POS',
  openGraph: {
    type: 'website',
    siteName: 'Kilo Pay POS',
    title: 'Kilo Pay POS: sales and stock for shops that sell by weight',
    description: 'Sell by weight, print Bluetooth receipts, track stock and customers, and keep selling offline. 7-day free trial.',
    images: [{ url: '/logo-512.png', width: 512, height: 512, alt: 'Kilo Pay POS' }],
  },
  twitter: { card: 'summary', title: 'Kilo Pay POS', description: 'A simple till for shops that sell by weight. Works offline.' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#047857',
};

// Runs before the page paints so there is no white flash: dark when chosen, or when the device is dark and nothing was chosen
const THEME_SCRIPT = `try{var t=localStorage.getItem('theme');if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-paper font-sans text-ink">{children}</body>
    </html>
  );
}

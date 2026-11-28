import Link from 'next/link';
import type { ReactNode } from 'react';

export const SUPPORT_PHONE = process.env.SUPPORT_PHONE ?? '';
export const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL ?? '';

/** "Contact us" text that never prints an empty placeholder */
export function Contact() {
  if (!SUPPORT_PHONE && !SUPPORT_EMAIL) return <>the platform administrator who gave you access</>;
  return (
    <>
      {SUPPORT_PHONE ? <span className="font-medium">{SUPPORT_PHONE}</span> : null}
      {SUPPORT_PHONE && SUPPORT_EMAIL ? ' or ' : null}
      {SUPPORT_EMAIL ? <span className="font-medium">{SUPPORT_EMAIL}</span> : null}
    </>
  );
}

export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/login" className="text-sm font-medium text-brand-700 hover:underline">
        ← Back
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-xs text-stone-500">Last updated {updated}</p>
      <div className="mt-6 space-y-4 text-sm leading-6 text-stone-700 [&_h2]:mt-8 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-stone-900 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>
    </div>
  );
}

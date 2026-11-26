'use client';

import { btnCls, Card } from '@/components/ui';

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <div className="text-3xl">😕</div>
      <h1 className="mt-3 text-lg font-semibold">Something went wrong</h1>
      <p className="mt-1 text-sm text-stone-500">{error.message || 'Please try again.'}</p>
      <button onClick={reset} className={`${btnCls('primary')} mt-5`}>
        Try again
      </button>
    </Card>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** Pick the branch every page below is about. Stored in a cookie so each page can read it. */
export default function BranchBar({ branches, selected }: { branches: { id: string; name: string }[]; selected: string }) {
  const router = useRouter();
  const [value, setValue] = useState(selected);
  if (branches.length < 2) return null;

  function pick(id: string) {
    setValue(id);
    document.cookie = `bp_branch=${id}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  const chip = (on: boolean) => `rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 bg-surface text-stone-700 hover:bg-stone-50'}`;
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 bg-surface px-4 py-2.5" role="group" aria-label="Branch">
      <span className="text-xs font-medium uppercase tracking-wide text-stone-500">Branch</span>
      <button type="button" className={chip(value === '')} onClick={() => pick('')}>All branches</button>
      {branches.map((b) => (
        <button key={b.id} type="button" className={chip(value === b.id)} onClick={() => pick(b.id)}>{b.name}</button>
      ))}
    </div>
  );
}

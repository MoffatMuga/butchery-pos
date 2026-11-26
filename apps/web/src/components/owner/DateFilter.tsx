'use client';

import { useRouter } from 'next/navigation';
import { inputCls } from '@/components/ui';

export default function DateFilter({ path, value, max }: { path: string; value: string; max: string }) {
  const router = useRouter();
  return (
    <input
      type="date"
      aria-label="Date"
      value={value}
      max={max}
      onChange={(e) => e.target.value && router.push(`${path}?date=${e.target.value}`)}
      className={`${inputCls} w-auto`}
    />
  );
}

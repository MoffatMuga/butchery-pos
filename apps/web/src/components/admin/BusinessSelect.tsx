'use client';

import { useRouter } from 'next/navigation';
import { inputCls } from '@/components/ui';
import Select from '@/components/Select';

export default function BusinessSelect({
  options,
  value,
  days,
}: {
  options: { id: string; name: string }[];
  value: string;
  days: number;
}) {
  const router = useRouter();
  return (
    <Select
      aria-label="Business"
      value={value}
      onChange={(e) => {
        const qs = new URLSearchParams({ days: String(days) });
        if (e.target.value) qs.set('businessId', e.target.value);
        router.push(`/admin/statistics?${qs.toString()}`);
      }}
      className={`${inputCls} min-w-56`}
    >
      <option value="">All businesses combined</option>
      {options.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </Select>
  );
}

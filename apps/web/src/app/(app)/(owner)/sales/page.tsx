import type { Metadata } from 'next';
import DateFilter from '@/components/owner/DateFilter';
import SaleHistory from '@/components/owner/SaleHistory';
import { Card, EmptyState, Notice, PageHeader } from '@/components/ui';
import { apiSafe, getSellByCount, TZ_OFFSET, withBranch } from '@/lib/server';
import { dayBoundsIso, fmtDayLong, fmtKes, isDateParam, todayLocal } from '@/lib/format';
import type { SaleListItem, ShopDetails } from '@/lib/types';

export const metadata: Metadata = { title: 'Sales' };

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const byCount = await getSellByCount();
  const today = todayLocal(TZ_OFFSET);
  const sp = await searchParams;
  const date = isDateParam(sp.date) && sp.date <= today ? sp.date : today;
  const { from, to } = dayBoundsIso(date, TZ_OFFSET);

  const [res, shop] = await Promise.all([apiSafe<SaleListItem[]>(await withBranch(`/sales?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&limit=500`)), apiSafe<ShopDetails>('/shop')]);
  const shopInfo = { name: shop.error === null ? shop.data.name : 'Kilo Pay POS', phone: shop.error === null ? shop.data.phone : null, address: shop.error === null ? shop.data.address : null, footer: shop.error === null ? shop.data.receiptFooter : null };
  const total = res.data?.reduce((s, x) => s + x.total, 0) ?? 0;

  return (
    <>
      <PageHeader
        title="Sales"
        subtitle={fmtDayLong(date)}
        actions={<DateFilter path="/sales" value={date} max={today} />}
      />

      {res.error !== null ? (
        <Notice tone="error">{res.error}</Notice>
      ) : res.data.length === 0 ? (
        <Card>
          <EmptyState title="No sales on this day" hint="Sales appear here once a cashier's phone has uploaded them." />
        </Card>
      ) : (
        <>
          <p className="mb-3 text-sm text-stone-500">
            {res.data.length} {res.data.length === 1 ? 'sale' : 'sales'} · <span className="font-medium text-ink">{fmtKes(total)}</span>
          </p>
          <SaleHistory sales={res.data} shop={shopInfo} byCount={byCount} showCashier />
        </>
      )}
    </>
  );
}

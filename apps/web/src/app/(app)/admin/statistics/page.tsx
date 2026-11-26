import type { Metadata } from 'next';
import BusinessSelect from '@/components/admin/BusinessSelect';
import RangeTabs, { parseDays } from '@/components/RangeTabs';
import StatsView from '@/components/StatsView';
import { Notice, PageHeader } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import type { DailyStats, Overview } from '@/lib/types';

export const metadata: Metadata = { title: 'Statistics' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminStatistics({
  searchParams,
}: {
  searchParams: Promise<{ businessId?: string; days?: string }>;
}) {
  const sp = await searchParams;
  const days = parseDays(sp.days);
  const businessId = sp.businessId && UUID.test(sp.businessId) ? sp.businessId : '';

  const qs = new URLSearchParams({ days: String(days) });
  if (businessId) qs.set('businessId', businessId);

  const [ov, stats] = await Promise.all([
    apiSafe<Overview>('/admin/overview'),
    apiSafe<DailyStats>(`/admin/stats/daily?${qs.toString()}`),
  ]);

  const options = ov.data?.rows.map((r) => ({ id: r.id, name: r.name })) ?? [];

  return (
    <>
      <PageHeader
        title="Statistics"
        subtitle={stats.data?.business ? `Sales per day for ${stats.data.business.name}` : 'Sales per day across all businesses'}
        actions={
          <>
            <BusinessSelect options={options} value={businessId} days={days} />
            <RangeTabs basePath="/admin/statistics" current={days} extraParams={{ businessId }} />
          </>
        }
      />
      {stats.error !== null ? <Notice tone="error">{stats.error}</Notice> : <StatsView stats={stats.data} showBusinesses={!businessId} />}
    </>
  );
}

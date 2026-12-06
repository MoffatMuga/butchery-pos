import type { Metadata } from 'next';
import RangeTabs, { parseDays } from '@/components/RangeTabs';
import StatsView from '@/components/StatsView';
import { Notice, PageHeader } from '@/components/ui';
import { apiSafe, withBranch } from '@/lib/server';
import type { DailyStats } from '@/lib/types';

export const metadata: Metadata = { title: 'Statistics' };

export default async function OwnerStatistics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const days = parseDays((await searchParams).days);
  const stats = await apiSafe<DailyStats>(await withBranch(`/stats/daily?days=${days}`));

  return (
    <>
      <PageHeader title="Statistics" subtitle="How your sales are doing, day by day" actions={<RangeTabs basePath="/statistics" current={days} />} />
      {stats.error !== null ? <Notice tone="error">{stats.error}</Notice> : <StatsView stats={stats.data} />}
    </>
  );
}

'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Card, CardBody, CardHeader, EmptyState, QueryError, Segmented } from '@/components/admin';
import { MediaThumb } from '@/components/admin/media/MediaThumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { useGetProductStatsQuery } from '@/store/admin/analyticsApi';
import { FOOTNOTE, formatRate } from '../shared/stats';

const PERIODS = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
] as const;
type Period = (typeof PERIODS)[number]['value'];

const SHOWN = 6;
/** Name column, then visitors, views, enquiries and conversion. Narrow screens keep only visitors and views. */
const ROW = 'grid items-center gap-3 grid-cols-[minmax(0,1fr)_64px_64px] sm:grid-cols-[minmax(0,1fr)_72px_64px_84px_96px]';
const HIDE_ON_PHONE = 'max-sm:hidden';

function RowsSkeleton() {
  return (
    <div className="space-y-3" aria-busy>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-12 w-[38px] rounded-[10px]" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Which products visitors look at most, with how many of them went on to enquire. */
export function MostViewedCard() {
  const [period, setPeriod] = useState<Period>('30');
  const { data, isLoading, isFetching, error, refetch } = useGetProductStatsQuery({ days: Number(period), limit: SHOWN, sort: 'visitors' });
  const items = data?.items ?? [];

  return (
    <Card className="mb-[18px]">
      <CardHeader
        title="Most viewed products"
        action={<Segmented label="Period" value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p.value, label: p.label }))} />}
      />
      <CardBody className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : undefined}>
        {isLoading ? (
          <RowsSkeleton />
        ) : error ? (
          <QueryError error={error} onRetry={refetch} />
        ) : items.length === 0 ? (
          <EmptyState title="No product views yet">Views appear here once visitors who accept tracking start browsing.</EmptyState>
        ) : (
          <>
            <div className={`${ROW} pb-2 text-[11px] font-semibold uppercase tracking-[.1em] text-ink-mute`}>
              <span>Product</span>
              <span className="text-right">Visitors</span>
              <span className="text-right">Views</span>
              <span className={`text-right ${HIDE_ON_PHONE}`}>Enquiries</span>
              <span className={`text-right ${HIDE_ON_PHONE}`}>Conversion</span>
            </div>
            <ul className="divide-y divide-admin-line">
              {items.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/products/${p.id}`} className={`${ROW} py-[9px] hover:bg-sand-50`}>
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="relative h-12 w-[38px] flex-none overflow-hidden rounded-[10px] border-2 border-white bg-sand-200 shadow-[0_0_0_1px_#e6dccb]">
                        {p.cover && <MediaThumb media={p.cover} alt="" sizes="80px" />}
                      </span>
                      <span className="min-w-0">
                        <b className="block truncate font-semibold">{p.name}</b>
                        <span className="block text-[12px] text-ink-soft">{p.code}</span>
                      </span>
                    </span>
                    <b className="text-right tabular-nums">{p.uniqueVisitors}</b>
                    <span className="text-right tabular-nums text-ink-soft">{p.views}</span>
                    <span className={`text-right tabular-nums ${HIDE_ON_PHONE}`}>{p.enquiries}</span>
                    <span className={`text-right tabular-nums text-ink-soft ${HIDE_ON_PHONE}`}>{formatRate(p.conversion)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-3 text-[12px] text-ink-mute">{FOOTNOTE}</p>
      </CardBody>
    </Card>
  );
}

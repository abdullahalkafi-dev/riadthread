'use client';

import { Card, CardBody, CardHeader } from '@/components/admin';
import { Skeleton } from '@/components/ui/Skeleton';
import { useGetProductStatsQuery } from '@/store/admin/analyticsApi';
import { FOOTNOTE } from '../shared/stats';

const DAYS = 30;

/**
 * How visitors treated this product over the last 30 days. It reads the same
 * list the products page uses (one cached request), so opening an editor adds
 * no query of its own. A product nobody has touched is simply not in that list.
 */
export function PerformanceCard({ productId }: { productId: string }) {
  const { data, isLoading, isError } = useGetProductStatsQuery({ days: DAYS, limit: 100 });
  const row = data?.items.find((s) => s.id === productId);

  const figures: Array<[string, number | undefined]> = [
    ['Visitors', row?.uniqueVisitors ?? 0],
    ['Views', row?.views ?? 0],
    ['Card clicks', row?.cardClicks ?? 0],
    ['Added to list', row?.listAdds ?? 0],
    ['WhatsApp taps', row?.whatsappClicks ?? 0],
    ['Enquiries', row?.enquiries ?? 0],
  ];

  return (
    <Card>
      <CardHeader title={`Performance (${DAYS} days)`} />
      <CardBody>
        {isError ? (
          <p className="text-[13px] text-ink-soft">The figures could not be loaded.</p>
        ) : (
          <dl className="grid grid-cols-3 gap-x-3 gap-y-3.5">
            {figures.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11px] font-semibold uppercase tracking-[.08em] text-ink-mute">{label}</dt>
                <dd className="mt-0.5 font-display text-2xl leading-none tabular-nums">{isLoading ? <Skeleton className="h-6 w-8" /> : value}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-3.5 text-[12px] text-ink-mute">{FOOTNOTE}</p>
      </CardBody>
    </Card>
  );
}

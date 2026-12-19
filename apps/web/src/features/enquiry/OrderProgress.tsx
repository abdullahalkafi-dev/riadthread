'use client';

import Link from 'next/link';
import { formatWeight } from '@riad/shared';
import { cn } from '@/lib/cn';
import { lineGrams, lineQty, type EnquiryLine } from '@/store/site/enquiry.slice';
import { useOrderRules } from '@/store/site/orderRules';

/** Progress of the whole enquiry list towards the minimum order weight. Hidden when there is no weight minimum. */
export function OrderProgress({ lines, className }: { lines: EnquiryLine[]; className?: string }) {
  const { kg } = useOrderRules();
  if (kg <= 0 || lines.length === 0) return null;
  const min = kg * 1000;
  const grams = lines.reduce((n, l) => n + lineGrams(l), 0);
  const unknown = lines.some((l) => !l.grams && lineQty(l) > 0);
  const ok = grams >= min;
  return (
    <div className={cn('rounded-2xl bg-sand-100 p-4 ring-1 ring-sand-300', className)}>
      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand-200">
          <div className={cn('h-full rounded-full transition-[width] duration-500', ok ? 'bg-zellige-500' : 'bg-terracotta-500')} style={{ width: `${Math.min(100, (grams / min) * 100)}%` }} />
        </div>
        <p className="whitespace-nowrap text-sm">
          <strong>about {formatWeight(grams)}</strong> / {kg} kg
        </p>
      </div>
      <p aria-live="polite" className={cn('mt-2 text-[13px]', ok ? 'text-zellige-500' : 'text-terracotta-600')}>
        {ok
          ? `${kg} kg minimum reached. You can keep mixing styles.`
          : `about ${formatWeight(min - grams)} to go for the ${kg} kg minimum (mix any styles). You can still send your enquiry.`}
      </p>
      <p className="mt-1 text-xs text-ink-mute">Weights are approximate. See <Link href="/terms" className="underline">Terms</Link>.</p>
      {unknown && <p className="mt-1 text-xs text-ink-mute">Some styles have no weight listed yet; we will confirm the total.</p>}
    </div>
  );
}
